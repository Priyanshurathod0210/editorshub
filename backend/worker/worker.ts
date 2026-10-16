/**
 * Background worker. Run with `npm run worker` next to the web app.
 *   - Claims watermark jobs (FOR UPDATE SKIP LOCKED, so several workers are safe),
 *     downloads the master, renders the burned-in preview + poster with ffmpeg,
 *     uploads them to the private `previews` bucket, marks the job ready and
 *     emails the client.
 *   - Claims portfolio video jobs: converts an uploaded original into the web
 *     copy + poster the editor's site plays, then deletes the original.
 *   - Every minute, drains retainer queues (approved work waiting for a
 *     prepaid month that has now started). Once a day, cancels multipart
 *     uploads nobody finished, whose parts would otherwise stay billed.
 * Files go through backend/src/storage (Backblaze B2 or Supabase Storage).
 *
 * Modes:
 *   (none)    keep running and polling (laptop, a server).
 *   --once    run the minute tasks, process every waiting job, then exit
 *             (on-demand hosts like Modal: see modal/worker.py).
 *   --check   run the minute tasks, print {"pending": n} and exit, so a
 *             scheduler can start a --once run only when there is work.
 * Uses the service role. When PORT is set (a host that runs it as a web
 * service, like Render's free tier), it also answers GET / with a short status
 * so the host sees an open port and an uptime pinger can keep it awake.
 */
import { createServer } from "node:http";
import { createWriteStream, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { createClient } from "@supabase/supabase-js";
import { renderPoster, renderPreview, watermarkLine } from "../src/delivery/watermark";
import { renderWebCopy, renderWebPoster } from "../src/delivery/web-video";
import { portfolioVideoPrefix, storage } from "../src/storage";
import { abortStaleUploads } from "../src/storage/uploads";
import { describe, recordErrorWith } from "../src/observability/errors";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY!;
if (!url || !key) throw new Error("Worker needs NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY");
const db = createClient(url, key, { auth: { persistSession: false } });

const POLL_MS = Number(process.env.WORKER_POLL_MS ?? 3000);
const MODE = process.argv.includes("--once") ? "once" : process.argv.includes("--check") ? "check" : "loop";
let stopping = false;

/** A failure shows up in the platform admin's Errors list (never throws). */
function recordFailure(kind: string, e: unknown, editorId: string | null) {
  const { message, stack } = describe(e);
  return recordErrorWith(db, { source: "worker", message: `[${kind}] ${message}`, stack, editorId });
}

/**
 * Keeps a claimed job's lock fresh while it renders, so a long render isn't
 * taken for a crashed one and claimed again by another worker.
 */
function heartbeat(table: "processing_jobs" | "media_jobs", id: string) {
  const t = setInterval(() => {
    db.from(table).update({ locked_at: new Date().toISOString() }).eq("id", id).eq("status", "processing")
      .then(({ error }) => error && console.error(`[heartbeat ${id}]`, error.message));
  }, 5 * 60_000);
  return () => clearInterval(t);
}

/** Jobs a worker could claim now: waiting, or locked by a worker that stopped (same rules as the claim functions). */
async function pendingJobs() {
  const stale = (min: number) => new Date(Date.now() - min * 60_000).toISOString();
  const [a, b] = await Promise.all([
    db.from("processing_jobs").select("id", { count: "exact", head: true })
      .or(`status.eq.pending,and(status.eq.processing,locked_at.lt."${stale(30)}")`),
    db.from("media_jobs").select("id", { count: "exact", head: true })
      .or(`status.eq.pending,and(status.eq.processing,locked_at.lt."${stale(60)}")`),
  ]);
  if (a.error) throw a.error;
  if (b.error) throw b.error;
  return (a.count ?? 0) + (b.count ?? 0);
}

async function processOne(): Promise<boolean> {
  const { data: job, error } = await db.rpc("claim_processing_job");
  if (error) throw error;
  if (!job || !job.id) return false;

  const work = mkdtempSync(join(tmpdir(), "dailie-"));
  const t0 = Date.now();
  const stopBeat = heartbeat("processing_jobs", job.id);
  let editorId: string | null = null;
  try {
    const { data: v } = await db.from("deliverable_versions").select("*").eq("id", job.version_id).single();
    const { data: d } = await db.from("deliverables").select("id,title,client_id,editor_id").eq("id", v.deliverable_id).single();
    if (!d) throw new Error("deliverable missing");
    editorId = d.editor_id;
    // Falls back to the name alone while migration 0011 (watermark_text) isn't applied yet.
    const withText = await db.from("editors").select("display_name,watermark_text").eq("id", d.editor_id).single();
    const editor: { display_name?: string; watermark_text?: string | null } | null = withText.error
      ? (await db.from("editors").select("display_name").eq("id", d.editor_id).single()).data
      : withText.data;
    console.log(`[job ${job.id}] ${d.title} v${v.version_number} (attempt ${job.attempts})`);

    const input = join(work, "master");
    await download("masters", v.master_path, input);

    const output = join(work, "preview.mp4");
    const poster = join(work, "poster.jpg");
    const { duration } = await renderPreview({
      input,
      output,
      workDir: work,
      text: watermarkLine(editor?.watermark_text, editor?.display_name ?? "Editor"),
    });
    await renderPoster(output, poster, Math.min(2, (duration ?? 0) / 3));

    const base = `${d.editor_id}/${d.id}/${v.id}`;
    await storage().put("previews", `${base}/preview.mp4`, readFileSync(output), "video/mp4");
    await storage().put("previews", `${base}/poster.jpg`, readFileSync(poster), "image/jpeg");

    const { error: ce } = await db.rpc("complete_processing_job", {
      p_job: job.id,
      p_preview: `${base}/preview.mp4`,
      p_poster: `${base}/poster.jpg`,
      p_duration: duration,
    });
    if (ce) throw ce;
    console.log(`[job ${job.id}] ready in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
    await notifyClient(d.id, v.version_number).catch((e) => console.error("[notify]", e.message));
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error(`[job ${job.id}] failed: ${msg.slice(0, 500)}`);
    await db.rpc("fail_processing_job", { p_job: job.id, p_error: msg });
    await recordFailure("watermark", e, editorId);
  } finally {
    stopBeat();
    rmSync(work, { recursive: true, force: true });
  }
  return true;
}

/** Streams a stored file to disk through a short-lived signed link. */
async function download(bucket: "masters" | "previews", path: string, to: string) {
  const url = await storage().signedGetUrl(bucket, path, 60 * 60);
  if (!url) throw new Error(`sign ${bucket}: no link`);
  const res = await fetch(url);
  if (!res.ok || !res.body) throw new Error(`download ${bucket}: ${res.status}`);
  await pipeline(Readable.fromWeb(res.body as never), createWriteStream(to));
}

/**
 * Portfolio video: original (private) → web copy + poster (public). The copy
 * gets a fresh name each time so a cached old link never shows a new video.
 */
async function processMediaOne(): Promise<boolean> {
  const { data: job, error } = await db.rpc("claim_media_job");
  if (error) throw error;
  if (!job || !job.id) return false;

  const work = mkdtempSync(join(tmpdir(), "dailie-web-"));
  const t0 = Date.now();
  const prefix = portfolioVideoPrefix(job.editor_id, job.project_id);
  const stamp = Date.now().toString(36);
  const videoPath = `${prefix}${stamp}.mp4`;
  const posterPath = `${prefix}${stamp}.jpg`;
  let uploaded = false;
  const stopBeat = heartbeat("media_jobs", job.id);
  try {
    console.log(`[media ${job.id}] project ${job.project_id} (attempt ${job.attempts})`);
    const input = join(work, "source");
    await download("masters", job.source_path, input);
    const output = join(work, "web.mp4");
    const poster = join(work, "poster.jpg");
    const { duration } = await renderWebCopy(input, output);
    await renderWebPoster(output, poster, duration);

    const store = storage();
    await store.put("public-assets", videoPath, readFileSync(output), "video/mp4", "public, max-age=31536000, immutable");
    await store.put("public-assets", posterPath, readFileSync(poster), "image/jpeg", "public, max-age=31536000, immutable");
    uploaded = true;

    const { data: applied, error: ce } = await db.rpc("complete_media_job", {
      p_job: job.id,
      p_source: job.source_path,
      p_video_url: store.publicUrl(videoPath),
      p_poster_url: store.publicUrl(posterPath),
    });
    if (ce) throw ce;
    if (!applied) {
      // The editor replaced or removed this video while it converted.
      await store.remove("public-assets", [videoPath, posterPath]);
      console.log(`[media ${job.id}] superseded; discarded the copy`);
      return true;
    }
    // Earlier copies of this project's video and the original are no longer needed.
    const { data: proj } = await db.from("portfolio_projects").select("thumbnail_url").eq("id", job.project_id).maybeSingle();
    const keep = new Set([videoPath, posterPath, ...ownedPaths(proj?.thumbnail_url ?? null, prefix)]);
    await cleanupPrefix("public-assets", prefix, keep);
    await store.remove("masters", [job.source_path]);
    console.log(`[media ${job.id}] ready in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error(`[media ${job.id}] failed: ${msg.slice(0, 500)}`);
    if (uploaded) await storage().remove("public-assets", [videoPath, posterPath]).catch(() => undefined);
    await db.rpc("fail_media_job", { p_job: job.id, p_source: job.source_path, p_error: friendlyMediaError(msg) });
    await recordFailure("portfolio video", e, job.editor_id ?? null);
  } finally {
    stopBeat();
    rmSync(work, { recursive: true, force: true });
  }
  return true;
}

/** Paths under prefix that a stored public URL points at (an older poster kept as the thumbnail). */
function ownedPaths(url: string | null, prefix: string) {
  if (!url) return [];
  const i = url.indexOf(prefix);
  return i < 0 ? [] : [decodeURIComponent(url.slice(i).split("?")[0])];
}

async function cleanupPrefix(bucket: "public-assets", prefix: string, keep: Set<string>) {
  const store = storage();
  const stale = (await store.list(bucket, prefix)).map((o) => o.path).filter((p) => !keep.has(p));
  if (stale.length) await store.remove(bucket, stale);
}

/** What the editor sees in the dashboard when a conversion fails. */
function friendlyMediaError(msg: string) {
  if (/Invalid data found|moov atom not found|could not find codec|does not contain any stream/i.test(msg)) {
    return "We couldn't read this video file. Export it again as MP4 (H.264) or MOV and upload it.";
  }
  if (/download masters: 404/.test(msg)) return "The uploaded file is missing. Upload it again.";
  return msg.slice(0, 2000);
}

async function notifyClient(deliverableId: string, version: number) {
  // Imported lazily so the worker still runs if email isn't configured.
  const { notifyNewVersion } = await import("../src/notifications/notify");
  const { currentPortalUrl } = await import("../src/delivery/portal");
  const { data: d } = await db.from("deliverables").select("id,title,client_id,editor_id").eq("id", deliverableId).single();
  if (!d) return;
  const [{ data: client }, { data: editor }] = await Promise.all([
    db.from("clients").select("name,email").eq("id", d.client_id).single(),
    db.from("editors").select("display_name").eq("id", d.editor_id).single(),
  ]);
  const portal = await currentPortalUrl(d.client_id);
  await notifyNewVersion({
    to: client?.email ?? null,
    clientName: client?.name ?? "",
    editorName: editor?.display_name ?? "",
    title: d.title,
    version,
    portalUrl: portal ? `${portal.url}/d/${d.id}` : null,
  });
}

let lastSweep = 0;

/** A short-lived run sweeps only in the first 5 minutes after 03:00 UTC, so a 5-minute schedule sweeps once a day. */
function sweepDue() {
  if (MODE === "loop") return Date.now() - lastSweep > 24 * 60 * 60 * 1000;
  const now = new Date();
  return now.getUTCHours() === 3 && now.getUTCMinutes() < 5;
}

async function tick() {
  const { data, error } = await db.rpc("drain_all_retainer_queues");
  if (error) console.error("[drain]", error.message);
  else if (data) console.log(`[drain] unlocked ${data} waiting deliverable(s)`);
  if (sweepDue()) {
    lastSweep = Date.now();
    await abortStaleUploads()
      .then((n) => n && console.log(`[sweep] cancelled ${n} unfinished upload(s)`))
      .catch((e) => console.error("[sweep]", e instanceof Error ? e.message : e));
  }
}

let lastLoop = Date.now();
let busy = false;

/** Status only: no job or customer details, and nothing to act on. */
function serveHealth(port: number) {
  createServer((req, res) => {
    const idle = Math.round((Date.now() - lastLoop) / 1000);
    // A render can hold the loop for a long time; only an idle loop that stopped turning is unhealthy.
    const ok = busy || idle < 300;
    res.writeHead(ok ? 200 : 503, { "Content-Type": "application/json", "Cache-Control": "no-store" });
    res.end(req.method === "HEAD" ? undefined : JSON.stringify({ ok, busy, secondsSinceLoop: idle }));
  }).listen(port, () => console.log(`health on :${port}`));
}

/** --once and --check: one pass, then exit. Errors exit non-zero so the host logs a failed run. */
async function runOnce() {
  if (MODE === "check") {
    await tick();
    console.log(JSON.stringify({ pending: await pendingJobs() }));
    return;
  }
  await tick();
  let done = 0;
  while ((await processOne()) || (await processMediaOne())) done++;
  console.log(`[once] processed ${done} job(s)`);
}

async function main() {
  if (MODE !== "loop") {
    await runOnce();
    process.exit(0);
  }
  console.log("worker up");
  if (process.env.PORT) serveHealth(Number(process.env.PORT));
  let lastTick = 0;
  process.on("SIGINT", () => (stopping = true));
  process.on("SIGTERM", () => (stopping = true));
  while (!stopping) {
    try {
      if (Date.now() - lastTick > 60_000) {
        lastTick = Date.now();
        await tick();
      }
      lastLoop = Date.now();
      // Client previews first: a client is waiting on those.
      busy = true;
      const did = (await processOne()) || (await processMediaOne());
      busy = false;
      lastLoop = Date.now();
      if (!did) await new Promise((r) => setTimeout(r, POLL_MS));
    } catch (e) {
      busy = false;
      console.error("[loop]", e instanceof Error ? e.message : e);
      await recordFailure("loop", e, null);
      await new Promise((r) => setTimeout(r, POLL_MS * 3));
    }
  }
  console.log("worker stopped");
}

main().catch((e) => {
  console.error("[fatal]", e instanceof Error ? e.message : e);
  process.exit(1);
});

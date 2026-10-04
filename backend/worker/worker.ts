/**
 * Background worker. Run with `npm run worker` next to the web app.
 *   - Claims watermark jobs (FOR UPDATE SKIP LOCKED, so several workers are safe),
 *     downloads the master, renders the burned-in preview + poster with ffmpeg,
 *     uploads them to the private `previews` bucket, marks the job ready and
 *     emails the client.
 *   - Every minute, drains retainer queues (approved work waiting for a
 *     prepaid month that has now started).
 * Uses the service role; never exposed to the internet.
 */
import { createWriteStream, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { createClient } from "@supabase/supabase-js";
import { renderPoster, renderPreview } from "../src/delivery/watermark";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY!;
if (!url || !key) throw new Error("Worker needs NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY");
const db = createClient(url, key, { auth: { persistSession: false } });

const POLL_MS = Number(process.env.WORKER_POLL_MS ?? 3000);
let stopping = false;

async function processOne(): Promise<boolean> {
  const { data: job, error } = await db.rpc("claim_processing_job");
  if (error) throw error;
  if (!job || !job.id) return false;

  const work = mkdtempSync(join(tmpdir(), "dailies-"));
  const t0 = Date.now();
  try {
    const { data: v } = await db.from("deliverable_versions").select("*").eq("id", job.version_id).single();
    const { data: d } = await db.from("deliverables").select("id,title,client_id,editor_id").eq("id", v.deliverable_id).single();
    if (!d) throw new Error("deliverable missing");
    const [{ data: client }, { data: editor }] = await Promise.all([
      db.from("clients").select("name,company,email").eq("id", d.client_id).single(),
      db.from("editors").select("display_name").eq("id", d.editor_id).single(),
    ]);
    console.log(`[job ${job.id}] ${d.title} v${v.version_number} (attempt ${job.attempts})`);

    const { data: signed, error: se } = await db.storage.from("masters").createSignedUrl(v.master_path, 60 * 60);
    if (se || !signed) throw new Error(`sign master: ${se?.message}`);
    const res = await fetch(signed.signedUrl);
    if (!res.ok || !res.body) throw new Error(`download master: ${res.status}`);
    const input = join(work, "master");
    await pipeline(Readable.fromWeb(res.body as never), createWriteStream(input));

    const output = join(work, "preview.mp4");
    const poster = join(work, "poster.jpg");
    const { duration } = await renderPreview({
      input,
      output,
      workDir: work,
      clientLabel: (client?.company || client?.name || "Client").toUpperCase(),
      editorLabel: (editor?.display_name ?? "Editor").toUpperCase(),
    });
    await renderPoster(output, poster, Math.min(2, (duration ?? 0) / 3));

    const base = `${d.editor_id}/${d.id}/${v.id}`;
    const up1 = await db.storage.from("previews").upload(`${base}/preview.mp4`, readFileSync(output), { contentType: "video/mp4", upsert: true });
    if (up1.error) throw up1.error;
    const up2 = await db.storage.from("previews").upload(`${base}/poster.jpg`, readFileSync(poster), { contentType: "image/jpeg", upsert: true });
    if (up2.error) throw up2.error;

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
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
  return true;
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

async function tick() {
  const { data, error } = await db.rpc("drain_all_retainer_queues");
  if (error) console.error("[drain]", error.message);
  else if (data) console.log(`[drain] unlocked ${data} waiting deliverable(s)`);
}

async function main() {
  console.log("worker up");
  let lastTick = 0;
  process.on("SIGINT", () => (stopping = true));
  process.on("SIGTERM", () => (stopping = true));
  while (!stopping) {
    try {
      if (Date.now() - lastTick > 60_000) {
        lastTick = Date.now();
        await tick();
      }
      const did = await processOne();
      if (!did) await new Promise((r) => setTimeout(r, POLL_MS));
    } catch (e) {
      console.error("[loop]", e instanceof Error ? e.message : e);
      await new Promise((r) => setTimeout(r, POLL_MS * 3));
    }
  }
  console.log("worker stopped");
}

main();

/**
 * Clicks through the real UI in headless Chrome, as the demo editor and as
 * their client, against the running app (`npm run dev`, which also runs the
 * worker) and the live Supabase project:
 *
 *   editor: new client (one-time) → add a video → upload a master in the browser
 *   worker: renders the watermarked preview
 *   client: opens the link → leaves a timed note → approves → invoice issued
 *   editor: sees the invoice → marks it paid offline
 *   client: downloads the full-quality master
 *
 * Everything it creates is deleted at the end.
 *   npm run test:ui
 */
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium, type Page } from "playwright-core";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { run } from "../backend/src/delivery/watermark";
import { createPortalLink } from "../backend/src/delivery/portal";

const APP = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
const info = JSON.parse(readFileSync("demo-account.local.json", "utf8"));
const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
let failures = 0;
const check = (name: string, ok: boolean, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`);
  if (!ok) failures++;
};

async function editorCookies() {
  const jar = new Map<string, string>();
  const supa = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: { getAll: () => [...jar].map(([name, value]) => ({ name, value })), setAll: (c) => c.forEach(({ name, value }) => jar.set(name, value)) },
  });
  const { error } = await supa.auth.signInWithPassword({ email: info.email, password: info.password });
  if (error) throw error;
  return [...jar].map(([name, value]) => ({ name, value, domain: new URL(APP).hostname, path: "/", sameSite: "Lax" as const }));
}

async function waitFor(fn: () => Promise<boolean>, ms: number, every = 2000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (await fn()) return true;
    await new Promise((r) => setTimeout(r, every));
  }
  return false;
}

async function main() {
  const stamp = Date.now().toString(36);
  const clientName = `UI Test Client ${stamp}`;
  const work = mkdtempSync(join(tmpdir(), "ui-flow-"));
  const master = join(work, "cut.mp4");
  await run(["-hide_banner", "-y", "-f", "lavfi", "-i", "testsrc2=size=1280x720:rate=24:duration=4", "-f", "lavfi", "-i", "sine=duration=4", "-c:v", "libx264", "-preset", "ultrafast", "-pix_fmt", "yuv420p", "-c:a", "aac", "-shortest", master]);

  const browser = await chromium.launch({ channel: "chrome", headless: true });
  const editorCtx = await browser.newContext({ viewport: { width: 1360, height: 900 } });
  await editorCtx.addCookies(await editorCookies());
  const ed: Page = await editorCtx.newPage();
  const pageErrors: string[] = [];
  ed.on("pageerror", (e) => pageErrors.push(e.message));
  let clientId: string | null = null;
  let editorId = "";

  try {
    // ── Editor: new client with a one-time project ─────────────────────────
    await ed.goto(`${APP}/dashboard/clients/new`);
    await ed.getByLabel("Name", { exact: true }).fill(clientName);
    await ed.getByLabel("Project name").fill("UI test film");
    await ed.getByText("One-time", { exact: true }).click();
    await ed.getByRole("button", { name: "Create client" }).click();
    await ed.waitForURL(/\/dashboard\/engagements\//, { timeout: 30000 });
    check("editor created a client and landed on the project", true);
    const c = await admin.from("clients").select("id, editor_id").eq("name", clientName).single();
    clientId = c.data!.id;
    editorId = c.data!.editor_id;

    // ── Editor: add a video with a price ───────────────────────────────────
    await ed.getByLabel("Title").fill("UI test cut");
    await ed.getByLabel(/^Price/).fill("1500");
    await ed.getByRole("button", { name: "Add and upload" }).click();
    await ed.waitForURL(/\/dashboard\/deliverables\//, { timeout: 30000 });
    check("editor added a video", true);

    // ── Editor: upload the master through the browser (resumable upload) ───
    await ed.locator('input[type="file"]').setInputFiles(master);
    await ed.getByRole("button", { name: /^Upload v1/ }).click();
    await ed.getByText("Uploaded. Watermarking the preview now.").waitFor({ timeout: 60000 });
    check("master uploaded from the browser", true);
    const d = await admin.from("deliverables").select("id").eq("client_id", clientId).single();
    const deliverableId = d.data!.id;

    const rendered = await waitFor(async () => {
      const r = await admin.from("deliverables").select("status").eq("id", deliverableId).single();
      return r.data?.status === "in_review";
    }, 120000);
    check("worker rendered the watermarked preview", rendered);

    // ── Client: open the link, leave a note, approve ───────────────────────
    const { url: portal } = await createPortalLink(editorId, clientId!, 7);
    const clientCtx = await browser.newContext({ viewport: { width: 1360, height: 900 } });
    const cl = await clientCtx.newPage();
    cl.on("pageerror", (e) => pageErrors.push(e.message));
    await cl.goto(portal);
    await cl.getByRole("link", { name: "UI test cut" }).click();
    await cl.waitForURL(/\/d\//);
    await cl.locator("video").waitFor();
    const note = `Tighten this cut ${stamp}`;
    await cl.getByPlaceholder("What should change here?").fill(note);
    await cl.getByRole("button", { name: "Add note" }).click();
    const noted = await waitFor(async () => (await admin.from("comments").select("id").eq("deliverable_id", deliverableId).eq("body", note)).data?.length === 1, 20000, 1000);
    check("client left a timestamped note", noted);
    cl.once("dialog", (dlg) => dlg.accept());
    await cl.getByRole("button", { name: /^Approve v1/ }).click();
    // After approving, the page swaps the approve bar for a pay-to-unlock button.
    await cl.getByRole("link", { name: /Pay .*1,500 to unlock/ }).waitFor({ timeout: 30000 });
    check("client approved and is offered pay-to-unlock", true);
    const inv = await admin.from("invoices").select("id, total_paise, status").eq("client_id", clientId).single();
    check("invoice issued for the video price", inv.data?.status === "issued" && inv.data?.total_paise === 150000, `${inv.data?.total_paise}`);
    const locked = await fetch(`${portal}/download/${deliverableId}`, { redirect: "manual" });
    check("client can't download before payment", locked.status === 403);

    // ── Editor: sees the note and the invoice, marks it paid offline ───────
    await ed.goto(`${APP}/dashboard/deliverables/${deliverableId}`);
    check("editor sees the client's note", await ed.getByText(note).waitFor({ timeout: 15000 }).then(() => true, () => false));
    await ed.goto(`${APP}/dashboard/invoices/${inv.data!.id}`);
    await ed.getByPlaceholder("Reference (UPI ref, cheque no.)").fill(`UPI-${stamp}`);
    ed.once("dialog", (dlg) => dlg.accept());
    await ed.getByRole("button", { name: "Mark paid offline" }).click();
    const paid = await waitFor(async () => (await admin.from("invoices").select("status").eq("id", inv.data!.id).single()).data?.status === "paid", 30000, 1000);
    await ed.getByRole("button", { name: "Mark paid offline" }).waitFor({ state: "detached", timeout: 30000 });
    check("editor marked the invoice paid (page updated)", paid);

    // ── Client: download ───────────────────────────────────────────────────
    await cl.goto(portal);
    const seesDownload = await cl.getByRole("link", { name: "Download" }).first().waitFor({ timeout: 15000 }).then(() => true, () => false);
    if (!seesDownload) await cl.screenshot({ path: "ui-flow-portal.local.png", fullPage: true });
    check("client sees Download after payment", seesDownload);
    const dl = await fetch(`${portal}/download/${deliverableId}`, { redirect: "manual" });
    const file = dl.status === 302 ? await fetch(dl.headers.get("location")!) : null;
    const bytes = file ? (await file.arrayBuffer()).byteLength : 0;
    check("client downloads the exact master", bytes === readFileSync(master).length, `${bytes} bytes`);
    check("no browser errors on any page", pageErrors.length === 0, pageErrors.join(" | ").slice(0, 200));
  } catch (e) {
    failures++;
    console.error("FAIL  flow stopped:", (e as Error).message.split("\n")[0]);
    for (const pg of editorCtx.pages()) {
      await pg.screenshot({ path: "ui-flow-failure.local.png", fullPage: true }).catch(() => {});
      const err = await pg.locator("[role=alert], .text-error-ink").allInnerTexts().catch(() => []);
      if (err.length) console.error("on-page error:", err.join(" | "));
    }
    if (pageErrors.length) console.error("browser errors:", pageErrors.join(" | ").slice(0, 400));
  } finally {
    await browser.close();
    if (clientId && editorId) {
      const { data: files } = await admin.storage.from("masters").list(`${editorId}`, { limit: 1000 });
      void files;
      const { data: dels } = await admin.from("deliverables").select("id").eq("client_id", clientId);
      for (const d of dels ?? []) {
        for (const bucket of ["masters", "previews"]) {
          const walk = async (p: string): Promise<string[]> => {
            const { data } = await admin.storage.from(bucket).list(p, { limit: 1000 });
            const out: string[] = [];
            for (const f of data ?? []) out.push(...(f.id ? [`${p}/${f.name}`] : await walk(`${p}/${f.name}`)));
            return out;
          };
          const paths = await walk(`${editorId}/${d.id}`);
          if (paths.length) await admin.storage.from(bucket).remove(paths);
        }
      }
      await admin.from("clients").delete().eq("id", clientId);
    }
    rmSync(work, { recursive: true, force: true });
    console.log(failures ? `\n${failures} check(s) failed` : "\nUI flow verified end to end. Test data removed.");
    process.exitCode = failures ? 1 : 0;
  }
}

main().catch((e) => {
  console.error("UI flow aborted:", e.message ?? e);
  failures++;
  process.exitCode = 1;
});

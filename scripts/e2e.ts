/**
 * Live end-to-end run against the real Supabase project + the running dev
 * server. Creates a throwaway editor, exercises every billing path over real
 * HTTP, then deletes everything it created.
 *
 *   npm run dev            # terminal 1
 *   npm run e2e            # terminal 2 (spawns the worker itself)
 *
 * Needs migrations applied. Razorpay keys are optional: without them the run
 * uses a fake editor gateway (webhook + signature paths are fully offline) and
 * skips real order creation.
 */
import { spawn } from "node:child_process";
import { request } from "node:http";
import { createHmac, randomUUID } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { run } from "../backend/src/delivery/watermark";
import { encryptSecret } from "../backend/src/security/crypto";
import { createPortalLink } from "../backend/src/delivery/portal";
import { BUCKETS, storage } from "../backend/src/storage";
import { beginUpload } from "../backend/src/storage/uploads";

const APP = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const RZP_ID = process.env.RAZORPAY_KEY_ID ?? "";
const RZP_SECRET = process.env.RAZORPAY_KEY_SECRET ?? "";
const haveKeys = RZP_ID.startsWith("rzp_test_") && !!RZP_SECRET;
const WEBHOOK_SECRET = `whsec_e2e_${randomUUID()}`; // for the throwaway editor's own gateway

const admin = createClient(URL_, SERVICE, { auth: { persistSession: false } });
let failures = 0;
const results: string[] = [];
function check(name: string, ok: boolean, detail = "") {
  const line = `${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`;
  results.push(line);
  console.log(line);
  if (!ok) failures++;
}
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const hmac = (secret: string, s: string) => createHmac("sha256", secret).update(s).digest("hex");
async function must<T>(p: PromiseLike<{ data: T; error: { message: string } | null }>, what: string): Promise<NonNullable<T>> {
  const { data, error } = await p;
  if (error) throw new Error(`${what}: ${error.message}`);
  if (data === null || data === undefined) throw new Error(`${what}: no data`);
  return data as NonNullable<T>;
}
/** GET with an explicit Host header (fetch drops it), for subdomain routing. */
function getWithHost(host: string, path = "/"): Promise<{ status: number; body: string }> {
  const u = new URL(APP);
  return new Promise((resolve, reject) => {
    const req = request({ hostname: u.hostname, port: u.port || 80, path, headers: { host } }, (res) => {
      let body = "";
      res.on("data", (c) => (body += c));
      res.on("end", () => resolve({ status: res.statusCode ?? 0, body }));
    });
    req.on("error", reject);
    req.end();
  });
}
async function http(path: string, init?: RequestInit) {
  return fetch(`${APP}${path}`, { redirect: "manual", ...init });
}
async function post(path: string, body: unknown, headers: Record<string, string> = {}) {
  return http(path, { method: "POST", headers: { "Content-Type": "application/json", ...headers }, body: typeof body === "string" ? body : JSON.stringify(body) });
}
async function webhook(editorId: string, evt: unknown, eventId: string, secret = WEBHOOK_SECRET) {
  const raw = JSON.stringify(evt);
  return post(`/api/webhooks/razorpay/${editorId}`, raw, { "x-razorpay-signature": hmac(secret, raw), "x-razorpay-event-id": eventId });
}

async function main() {
  const t0 = Date.now();
  const stamp = Date.now().toString(36);
  console.log(`E2E against ${APP}  (Razorpay test keys: ${haveKeys ? "yes" : "no, offline gateway"})\n`);
  const health = await http("/login").catch(() => null);
  if (!health || health.status !== 200) throw new Error(`Dev server not reachable at ${APP}. Run npm run dev first.`);

  // ── Editor via the real auth + RLS path ─────────────────────────────────────
  const email = `e2e+${stamp}@example.com`;
  const password = randomUUID();
  // New accounts need an approved email (migration 0009); harmless before it runs.
  await admin.rpc("approve_early_access_email", { p_email: email, p_source: "admin" });
  const created = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: "E2E Editor" } });
  if (created.error) throw created.error;
  const uid = created.data.user.id;
  let editorId = "";
  const work = mkdtempSync(join(tmpdir(), "e2e-"));
  try {
    const user: SupabaseClient = createClient(URL_, ANON, { auth: { persistSession: false } });
    const signIn = await user.auth.signInWithPassword({ email, password });
    check("editor can sign in", !signIn.error, signIn.error?.message);

    const editor = await must(user.from("editors").insert({ owner_id: uid, slug: `e2e-${stamp}`, display_name: "E2E Editor" }).select("*").single(), "create editor");
    editorId = editor.id;
    const sub = await must(admin.from("editor_subscriptions").select("*").eq("editor_id", editorId).single(), "sub");
    check("new editor starts on Pro trial", sub.plan_key === "pro" && sub.status === "trialing");
    const pub = await user.from("editors").update({ published: true }).eq("id", editorId);
    check("editor can publish own site via RLS", !pub.error, pub.error?.message);
    const esc = await user.from("editors").update({ suspended: false }).eq("id", editorId);
    check("editor cannot write platform-only columns", !!esc.error);

    // Offline gateway for this throwaway editor (so webhooks verify with a secret we know).
    await must(admin.from("editor_payment_accounts").insert({
      editor_id: editorId,
      razorpay_key_id: haveKeys ? RZP_ID : `rzp_test_e2e${stamp}`,
      razorpay_key_secret_enc: encryptSecret(haveKeys ? RZP_SECRET : `secret_${stamp}`),
      razorpay_webhook_secret_enc: encryptSecret(WEBHOOK_SECRET),
    }).select("editor_id").single(), "payment account");

    // Site renders on the platform path and via Host header (subdomain routing).
    const site = await http(`/s/e2e-${stamp}`);
    check("editor site renders (/s/<slug>)", site.status === 200);
    const sub2 = await getWithHost(`e2e-${stamp}.${process.env.NEXT_PUBLIC_ROOT_DOMAIN ?? "localhost:3000"}`);
    check("editor site renders on its subdomain", sub2.status === 200 && sub2.body.includes("E2E Editor"));

    // ── Clients, engagements, deliverables (RLS client) ──────────────────────
    const client = await must(user.from("clients").insert({ editor_id: editorId, name: "E2E Client", email: "e2e-client@example.com" }).select("id").single(), "client");
    const mk = (billing: string, extra: Record<string, unknown> = {}) =>
      must(user.from("engagements").insert({ editor_id: editorId, client_id: client.id, title: `${billing} project`, billing_type: billing, ...extra }).select("id").single(), billing);
    const gOne = await mk("one_time");
    const gTab = await mk("open_tab");
    const gRet = await mk("retainer", { retainer_amount_paise: 2500000, slots_per_cycle: 2 });
    const del = (g: { id: string }, title: string, price: number) =>
      must(user.from("deliverables").insert({ editor_id: editorId, engagement_id: g.id, client_id: client.id, title, price_paise: price }).select("*").single(), title);
    const d1 = await del(gOne, "One-time cut", 450000);
    const d2 = await del(gTab, "Tab video A", 100000);
    const d3 = await del(gTab, "Tab video B", 200000);
    const d4 = await del(gRet, "Retainer reel", 0);
    const all = [d1, d2, d3, d4];

    // ── Upload masters exactly as the browser does, then register versions ───
    const src = join(work, "master.mp4");
    await run(["-hide_banner", "-y", "-f", "lavfi", "-i", "testsrc2=size=1920x1080:rate=24:duration=3", "-f", "lavfi", "-i", "sine=frequency=330:duration=3", "-c:v", "libx264", "-preset", "ultrafast", "-c:a", "aac", "-shortest", src]);
    const masterBytes = readFileSync(src);
    const versions: Record<string, string> = {};
    for (const d of all) {
      const path = `${editorId}/${d.id}/${randomUUID()}.mp4`;
      const plan = await beginUpload({ bucket: "masters", path, contentType: "video/mp4", size: masterBytes.length, editorId });
      if (plan.driver === "supabase") {
        const up = await admin.storage.from("masters").uploadToSignedUrl(path, plan.token, masterBytes, { contentType: "video/mp4" });
        if (up.error) throw up.error;
      } else if (plan.mode === "single") {
        const res = await fetch(plan.url, { method: "PUT", headers: plan.headers, body: masterBytes });
        if (!res.ok) throw new Error(`upload ${res.status}: ${await res.text()}`);
      } else throw new Error("test master unexpectedly needs a multipart upload");
      versions[d.id] = await must(admin.rpc("register_version", { p_deliverable: d.id, p_master_path: path, p_bytes: masterBytes.length, p_notes: null }), "register");
    }
    check(`masters uploaded via signed upload URLs (${storage().kind})`, true, `${all.length} files`);

    // ── Worker renders the watermarked previews ──────────────────────────────
    const worker = spawn(process.execPath, ["--import", "tsx", "--conditions=react-server", "--env-file=.env.local", "backend/worker/worker.ts"], { stdio: ["ignore", "pipe", "pipe"], env: { ...process.env, WORKER_POLL_MS: "1000" } });
    let workerLog = "";
    worker.stdout.on("data", (b) => (workerLog += b));
    worker.stderr.on("data", (b) => (workerLog += b));
    let ready = 0;
    for (let i = 0; i < 120 && ready < all.length; i++) {
      await sleep(2000);
      const vs = await must(admin.from("deliverable_versions").select("processing").in("id", Object.values(versions)), "versions");
      ready = vs.filter((v) => v.processing === "ready").length;
    }
    worker.kill();
    check("worker rendered every preview", ready === all.length, `${ready}/${all.length}${ready < all.length ? `; log: ${workerLog.slice(-400)}` : ""}`);
    const v1 = await must(admin.from("deliverable_versions").select("*").eq("id", versions[d1.id]).single(), "v1");
    const pv = await storage().signedGetUrl("previews", v1.preview_path, 60);
    if (!pv) throw new Error("preview url");
    const pvFile = join(work, "preview.mp4");
    const buf = Buffer.from(await (await fetch(pv)).arrayBuffer());
    (await import("node:fs")).writeFileSync(pvFile, buf);
    const probe = await run(["-hide_banner", "-i", pvFile, "-f", "null", "-"]).catch((e) => String(e));
    check("preview is a 1080p re-render (not the master)", /1920x1080/.test(probe) && buf.length !== masterBytes.length);
    const dstate = await must(admin.from("deliverables").select("status").eq("id", d1.id).single(), "d1");
    check("processed deliverable moved to in_review", dstate.status === "in_review");

    // ── Client portal over HTTP ──────────────────────────────────────────────
    const { token, url: portalUrl } = await createPortalLink(editorId, client.id, 30);
    const home = await http(`/c/${token}`);
    const homeHtml = await home.text();
    check("portal home loads for a valid link", home.status === 200 && homeHtml.includes("E2E Client".split(" ")[0]));
    check("portal sets noindex", homeHtml.includes("noindex"));
    check("open-tab videos hidden before consent", (await http(`/c/${token}/d/${d2.id}`)).status === 404);
    const review = await http(`/c/${token}/d/${d1.id}`);
    check("review page loads with a signed preview URL", review.status === 200 && (await review.text()).includes("/storage/v1/object/sign/previews/"));
    check("locked master can't be downloaded", (await http(`/c/${token}/download/${d1.id}`)).status === 403);
    check("bogus portal token is rejected", (await (await http(`/c/${"x".repeat(43)}`)).text()).includes("doesn"));

    // ── ONE-TIME: approve → invoice → forged payments rejected → webhook pay → unlock
    const ap1 = await must(admin.rpc("approve_deliverable", { p_deliverable: d1.id, p_version: versions[d1.id], p_actor: "client:e2e" }), "approve d1");
    const inv1Id = (ap1 as { invoice_id: string }).invoice_id;
    const inv1 = await must(admin.from("invoices").select("*").eq("id", inv1Id).single(), "inv1");
    check("approval issued a one-time invoice", inv1.status === "issued" && inv1.total_paise === 450000);
    check("invoice page loads in portal", (await http(`/c/${token}/invoices/${inv1Id}`)).status === 200);

    const order = await post("/api/pay/order", { token, invoiceId: inv1Id });
    const orderJson = await order.json();
    let orderId: string = orderJson.orderId ?? "";
    if (haveKeys) check("Razorpay order created for the invoice total", order.status === 200 && orderJson.amount === 450000 && orderId.startsWith("order_"), JSON.stringify(orderJson).slice(0, 120));
    else {
      check("order endpoint fails closed without real keys", order.status >= 400);
      orderId = `order_e2e${stamp}`;
      await admin.from("invoices").update({ razorpay_order_id: orderId }).eq("id", inv1Id);
    }

    const forged = await post("/api/pay/verify", { token, invoiceId: inv1Id, razorpay_order_id: orderId, razorpay_payment_id: "pay_FORGED000000", razorpay_signature: "0".repeat(64) });
    check("forged signature rejected", forged.status === 400);
    const swapped = await post("/api/pay/verify", { token, invoiceId: inv1Id, razorpay_order_id: "order_someoneElse", razorpay_payment_id: "pay_X", razorpay_signature: hmac(haveKeys ? RZP_SECRET : `secret_${stamp}`, "order_someoneElse|pay_X") });
    check("valid signature for a different order rejected", swapped.status === 400);
    const fakePay = await post("/api/pay/verify", { token, invoiceId: inv1Id, razorpay_order_id: orderId, razorpay_payment_id: "pay_DoesNotExist01", razorpay_signature: hmac(haveKeys ? RZP_SECRET : `secret_${stamp}`, `${orderId}|pay_DoesNotExist01`) });
    check("correctly signed but non-existent payment rejected", fakePay.status === 400);
    const still = await must(admin.from("invoices").select("status").eq("id", inv1Id).single(), "inv1 again");
    check("invoice still unpaid after all forgeries", still.status === "issued");
    check("master still locked after forgeries", (await http(`/c/${token}/download/${d1.id}`)).status === 403);

    const badSig = await post(`/api/webhooks/razorpay/${editorId}`, JSON.stringify({ event: "payment.captured" }), { "x-razorpay-signature": "0".repeat(64), "x-razorpay-event-id": `evt_bad_${stamp}` });
    check("webhook with a bad signature rejected", badSig.status === 401);
    const payEvt = (amount: number, pid: string) => ({ event: "payment.captured", payload: { payment: { entity: { id: pid, order_id: orderId, amount, currency: "INR", status: "captured" } } } });
    const short = await webhook(editorId, payEvt(100, `pay_short${stamp}`), `evt_short_${stamp}`);
    check("signed webhook with the wrong amount does not settle", short.status === 500 && (await must(admin.from("invoices").select("status").eq("id", inv1Id).single(), "x")).status === "issued");
    const good = await webhook(editorId, payEvt(450000, `pay_good${stamp}`), `evt_good_${stamp}`);
    check("signed payment.captured settles the invoice", good.status === 200 && (await must(admin.from("invoices").select("status").eq("id", inv1Id).single(), "x")).status === "paid");
    const replay = await webhook(editorId, payEvt(450000, `pay_good${stamp}`), `evt_good_${stamp}`);
    check("webhook replay is a no-op", replay.status === 200 && (await replay.json()).duplicate === true);

    const dl = await http(`/c/${token}/download/${d1.id}`);
    const loc = dl.headers.get("location") ?? "";
    check("unlocked master downloads via a short-lived signed URL", dl.status === 302 && loc.includes("/storage/v1/object/sign/masters/"));
    const got = await fetch(loc);
    check("signed URL serves the exact master", got.status === 200 && Buffer.from(await got.arrayBuffer()).length === masterBytes.length);

    // ── OPEN TAB: consent → approvals don't unlock → batch invoice → paid → both unlock
    await admin.from("engagements").update({ consent_accepted_at: new Date().toISOString(), consent_version: "open-tab-v1" }).eq("id", gTab.id);
    check("open-tab video visible after consent", (await http(`/c/${token}/d/${d2.id}`)).status === 200);
    for (const d of [d2, d3]) await must(admin.rpc("approve_deliverable", { p_deliverable: d.id, p_version: versions[d.id], p_actor: "client:e2e" }), "approve tab");
    check("open-tab approvals stay locked", (await http(`/c/${token}/download/${d2.id}`)).status === 403);
    const batchId = await must(admin.rpc("create_invoice", { p_editor: editorId, p_client: client.id, p_engagement: gTab.id, p_kind: "batch", p_items: [d2, d3].map((d) => ({ deliverable_id: d.id, description: d.title, amount_paise: d.price_paise })), p_notes: null, p_due_days: 7, p_tax_paise: 0 }), "batch");
    const batch = await must(admin.from("invoices").select("total_paise").eq("id", batchId).single(), "batch row");
    check("batch invoice totals its videos", batch.total_paise === 300000);
    const batchOrder = `order_batch${stamp}`;
    await admin.from("invoices").update({ razorpay_order_id: batchOrder }).eq("id", batchId);
    const bp = await webhook(editorId, { event: "order.paid", payload: { order: { entity: { id: batchOrder, amount_paid: 300000 } }, payment: { entity: { id: `pay_batch${stamp}`, order_id: batchOrder, amount: 300000, currency: "INR", status: "captured" } } } }, `evt_batch_${stamp}`);
    check("batch invoice paid", bp.status === 200);
    check("both open-tab videos unlocked together", (await http(`/c/${token}/download/${d2.id}`)).status === 302 && (await http(`/c/${token}/download/${d3.id}`)).status === 302);

    // ── RETAINER: approval waits without a paid month → subscription.charged → unlocks
    const ap4 = await must(admin.rpc("approve_deliverable", { p_deliverable: d4.id, p_version: versions[d4.id], p_actor: "client:e2e" }), "approve d4");
    check("retainer approval waits for a paid month", (ap4 as { awaiting_cycle: boolean }).awaiting_cycle === true);
    await admin.from("engagements").update({ razorpay_subscription_id: `sub_e2e${stamp}` }).eq("id", gRet.id);
    const now = Math.floor(Date.now() / 1000);
    const charged = { event: "subscription.charged", payload: { subscription: { entity: { id: `sub_e2e${stamp}`, status: "active", current_start: now - 60, current_end: now + 30 * 86400, notes: { kind: "retainer" } } }, payment: { entity: { id: `pay_ret${stamp}`, amount: 2500000, currency: "INR", status: "captured" } } } };
    const ch = await webhook(editorId, charged, `evt_ret_${stamp}`);
    check("subscription.charged opens a paid month", ch.status === 200 && (await ch.json()).result === "retainer.cycle_opened");
    check("waiting retainer video unlocked by the payment", (await http(`/c/${token}/download/${d4.id}`)).status === 302);
    const cyc = await must(admin.from("retainer_cycles").select("slots_used, slots_allowed").eq("engagement_id", gRet.id), "cycles");
    check("exactly one cycle, one slot used", cyc.length === 1 && cyc[0].slots_used === 1 && cyc[0].slots_allowed === 2);
    const ch2 = await webhook(editorId, charged, `evt_ret2_${stamp}`); // new event id, same payment → cycle idempotent
    await ch2.text();
    check("same payment delivered twice opens no second cycle", (await must(admin.from("retainer_cycles").select("id").eq("engagement_id", gRet.id), "c")).length === 1);

    // ── Links that expire ────────────────────────────────────────────────────
    console.log("… waiting 65 s for the 60-second download URL to expire");
    await sleep(65_000);
    const expiredUrl = await fetch(loc);
    check("signed download URL expires after 60 s", expiredUrl.status >= 400, `status ${expiredUrl.status}`);
    await admin.from("client_access_links").update({ expires_at: new Date(Date.now() - 1000).toISOString() }).eq("client_id", client.id).is("revoked_at", null);
    check("expired portal link shows the expiry page", (await (await http(`/c/${token}`)).text()).includes("expired"));
    check("expired portal link can't download", (await http(`/c/${token}/download/${d1.id}`)).status === 401);
    check("expired portal link can't start payment", (await post("/api/pay/order", { token, invoiceId: inv1Id })).status === 401);
    const fresh = await createPortalLink(editorId, client.id, 30);
    const second = await createPortalLink(editorId, client.id, 30);
    check("issuing a new link revokes the previous one", (await (await http(`/c/${fresh.token}`)).text()).includes("replaced") && (await http(`/c/${second.token}`)).status === 200);
    void portalUrl;

    // ── Tenant isolation on the live database ────────────────────────────────
    const otherEmail = `e2e-other+${stamp}@example.com`;
    await admin.rpc("approve_early_access_email", { p_email: otherEmail, p_source: "admin" });
    const other = await admin.auth.admin.createUser({ email: otherEmail, password, email_confirm: true });
    const otherClient = createClient(URL_, ANON, { auth: { persistSession: false } });
    await otherClient.auth.signInWithPassword({ email: otherEmail, password });
    const peek = await otherClient.from("clients").select("id").eq("editor_id", editorId);
    const peekInv = await otherClient.from("invoices").select("id").eq("editor_id", editorId);
    const secret = await otherClient.from("editor_payment_accounts").select("*");
    check("another editor sees none of this tenant's clients or invoices", (peek.data ?? []).length === 0 && (peekInv.data ?? []).length === 0);
    check("payment secrets unreadable by any user", !!secret.error || (secret.data ?? []).length === 0);
    const anonPeek = await createClient(URL_, ANON).from("deliverables").select("id").limit(1);
    check("anon sees no deliverables", (anonPeek.data ?? []).length === 0);
    if (other.data.user) await admin.auth.admin.deleteUser(other.data.user.id);
  } finally {
    // ── Cleanup: storage objects, then the user (cascades the whole tenant) ──
    if (editorId) {
      for (const bucket of BUCKETS) await storage().removePrefix(bucket, editorId);
    }
    await admin.auth.admin.deleteUser(uid);
    await admin.from("early_access_requests").delete().like("email", `e2e%+${stamp}@example.com`);
    rmSync(work, { recursive: true, force: true });
    console.log(`\n${results.length - failures}/${results.length} checks passed in ${((Date.now() - t0) / 1000).toFixed(0)} s. Test data removed.`);
    process.exitCode = failures ? 1 : 0;
  }
}

main().catch((e) => {
  console.error("E2E aborted:", e);
  process.exitCode = 1;
});

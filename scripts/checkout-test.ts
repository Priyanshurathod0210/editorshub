/**
 * Real Razorpay TEST-MODE checkout, driven in a headless Chrome, against the
 * running dev server and the seeded demo studio.
 *
 *   npm run dev          # terminal 1
 *   npm run seed:demo    # once
 *   npm run test:checkout
 *
 * Creates a fresh ₹499 open-tab video for the demo client, bills it, pays the
 * invoice through Razorpay's own checkout (Netbanking → test bank → Success),
 * then checks the server verified the payment with Razorpay and unlocked the
 * master. Nothing here uses real money: the keys are rzp_test_ keys.
 */
import { readFileSync } from "node:fs";
import { chromium } from "playwright-core";
import { createClient } from "@supabase/supabase-js";

const info = JSON.parse(readFileSync("demo-account.local.json", "utf8"));
const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
const KEY_ID = process.env.RAZORPAY_KEY_ID!;
const KEY_SECRET = process.env.RAZORPAY_KEY_SECRET!;
if (!KEY_ID?.startsWith("rzp_test_")) throw new Error("Refusing to run: RAZORPAY_KEY_ID must be a test key (rzp_test_…)");

let failures = 0;
const check = (name: string, ok: boolean, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`);
  if (!ok) failures++;
};
const one = async <T,>(p: PromiseLike<{ data: T; error: { message: string } | null }>, what: string): Promise<NonNullable<T>> => {
  const { data, error } = await p;
  if (error || data === null || data === undefined) throw new Error(`${what}: ${error?.message ?? "no data"}`);
  return data as NonNullable<T>;
};

async function main() {
  const editor = await one(admin.from("editors").select("id").eq("slug", "relay-demo").single(), "demo editor (run npm run seed:demo)");
  const tab = await one(admin.from("engagements").select("id, client_id").eq("editor_id", editor.id).eq("billing_type", "open_tab").limit(1).single(), "open tab");
  const donor = await one(
    admin.from("deliverable_versions").select("master_path, master_bytes, preview_path, poster_path, duration_seconds").eq("editor_id", editor.id).eq("processing", "ready").limit(1).single(),
    "a processed version to reuse",
  );

  // A fresh ₹499 video, processed by reusing an existing master + preview (keeps the test fast).
  const title = `Checkout test ${new Date().toISOString().slice(0, 16).replace("T", " ")}`;
  const d = await one(admin.from("deliverables").insert({ editor_id: editor.id, engagement_id: tab.id, client_id: tab.client_id, title, price_paise: 49900 }).select("id").single(), "deliverable");
  const versionId = await one(admin.rpc("register_version", { p_deliverable: d.id, p_master_path: donor.master_path, p_bytes: donor.master_bytes, p_notes: null }), "version");
  const job = await one(admin.from("processing_jobs").select("id").eq("version_id", versionId).single(), "job");
  await one(admin.rpc("complete_processing_job", { p_job: job.id, p_preview: donor.preview_path, p_poster: donor.poster_path, p_duration: donor.duration_seconds }).then((r) => ({ ...r, data: true })), "complete");
  await one(admin.rpc("approve_deliverable", { p_deliverable: d.id, p_version: versionId, p_actor: "client:checkout-test" }), "approve");
  const invoiceId = await one(
    admin.rpc("create_invoice", { p_editor: editor.id, p_client: tab.client_id, p_engagement: tab.id, p_kind: "batch", p_items: [{ deliverable_id: d.id, description: title, amount_paise: 49900 }], p_notes: "Razorpay test-mode checkout", p_due_days: 7, p_tax_paise: 0 }),
    "invoice",
  );
  const portal = info.portal.ana as string;
  const token = portal.split("/c/")[1];
  const before = await fetch(`${portal}/download/${d.id}`, { redirect: "manual" });
  check("master is locked before payment", before.status === 403);

  // ── Real checkout in Chrome ─────────────────────────────────────────────
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  const context = await browser.newContext({ viewport: { width: 1280, height: 860 } });
  const page = await context.newPage();
  try {
    await page.goto(`${portal}/invoices/${invoiceId}`);
    await page.getByRole("button", { name: /^Pay / }).click();
    const frame = (await (await page.waitForSelector("iframe.razorpay-checkout-frame", { timeout: 30000 })).contentFrame())!;
    const contact = frame.locator("input[name=contact]");
    await contact.waitFor({ timeout: 30000 });
    await contact.click();
    await contact.pressSequentially("9000090000", { delay: 50 }); // Razorpay's documented sample number
    await frame.getByRole("button", { name: "Continue" }).click();
    await frame.getByText("Netbanking", { exact: true }).first().click();
    // Choosing a bank opens Razorpay's test bank in a popup.
    const [bank] = await Promise.all([context.waitForEvent("page", { timeout: 30000 }), frame.getByText("ICICI Bank", { exact: true }).first().click()]);
    await bank.waitForLoadState();
    const successButton = bank.getByRole("button", { name: /success/i }).or(bank.getByText(/^success$/i)).first();
    await successButton.waitFor({ timeout: 30000 });
    check("Razorpay test bank page opened", true, new URL(bank.url()).host);
    await successButton.click();
    await page.getByText("Paid. Thank you.").waitFor({ timeout: 60000 });
    check("portal shows the invoice as paid after checkout", true);
  } catch (e) {
    await page.screenshot({ path: "checkout-failure.local.png" }).catch(() => {});
    throw e;
  } finally {
    await browser.close();
  }

  // ── What the server recorded ─────────────────────────────────────────────
  const inv = await one(admin.from("invoices").select("status, paid_via, razorpay_order_id, razorpay_payment_id, total_paise").eq("id", invoiceId).single(), "invoice after");
  check("invoice marked paid via Razorpay", inv.status === "paid" && inv.paid_via === "razorpay", `${inv.status}/${inv.paid_via}`);
  check("stored a real Razorpay payment id", /^pay_[A-Za-z0-9]+$/.test(inv.razorpay_payment_id ?? ""), inv.razorpay_payment_id ?? "");
  const rzp = await fetch(`https://api.razorpay.com/v1/payments/${inv.razorpay_payment_id}`, {
    headers: { Authorization: "Basic " + Buffer.from(`${KEY_ID}:${KEY_SECRET}`).toString("base64") },
  }).then((r) => r.json());
  check("Razorpay confirms: captured, same order, same amount", rzp.status === "captured" && rzp.order_id === inv.razorpay_order_id && rzp.amount === inv.total_paise, `${rzp.status} ${rzp.amount} ${rzp.method}`);
  const ev = await admin.from("payment_events").select("event_type").eq("invoice_id", invoiceId);
  check("verification recorded in the payment log", (ev.data ?? []).some((e) => e.event_type === "payment.verified"));
  const del = await one(admin.from("deliverables").select("unlocked_at, unlock_reason").eq("id", d.id).single(), "deliverable after");
  check("video unlocked by the paid invoice", !!del.unlocked_at && del.unlock_reason === "invoice_paid");
  const after = await fetch(`${portal}/download/${d.id}`, { redirect: "manual" });
  check("master now downloads", after.status === 302);
  void token;

  console.log(failures ? `\n${failures} check(s) failed` : "\nReal test-mode checkout verified end to end.");
  process.exitCode = failures ? 1 : 0;
}

main().catch((e) => {
  console.error("checkout test aborted:", e.message ?? e);
  process.exitCode = 1;
});

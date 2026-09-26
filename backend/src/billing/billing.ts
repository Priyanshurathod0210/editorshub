import "server-only";
import { createAdminClient, rpc } from "../db/admin";
import { currentPortalUrl } from "../delivery/portal";
import { notifyEditor, notifyInvoice, notifyUnlocked } from "../notifications/notify";
import { editorGateway, razorpay } from "../payments/razorpay";
import { formatINR } from "../domain/money";
import { env } from "../config/env";
import type { Engagement, Invoice } from "../db/types";

/**
 * Glue between the SQL state machine (0003) and the outside world
 * (email, Razorpay). Callers must already have authorised the actor.
 */

export async function sendInvoiceEmail(invoiceId: string) {
  const admin = createAdminClient();
  const { data: inv } = await admin.from("invoices").select("*").eq("id", invoiceId).single<Invoice>();
  if (!inv || inv.status !== "issued") return;
  const [{ data: client }, { data: editor }] = await Promise.all([
    admin.from("clients").select("name,email").eq("id", inv.client_id).single(),
    admin.from("editors").select("display_name,contact_email").eq("id", inv.editor_id).single(),
  ]);
  const portal = await currentPortalUrl(inv.client_id);
  await notifyInvoice({
    to: client?.email ?? null,
    clientName: client?.name ?? "there",
    editorName: editor?.display_name ?? "Your editor",
    number: inv.number,
    total: inv.total_paise,
    url: portal ? `${portal.url}/invoices/${inv.id}` : null,
    replyTo: editor?.contact_email ?? undefined,
  });
}

/** Settle an invoice (verified payment, offline, etc.) and tell everyone. */
export async function settleInvoice(invoiceId: string, via: "razorpay" | "offline" | "simulator", paymentId: string | null, amountPaise: number | null) {
  const res = await rpc<{ already_paid: boolean; unlocked: number }>("mark_invoice_paid", {
    p_invoice: invoiceId,
    p_via: via,
    p_payment_id: paymentId,
    p_amount_paise: amountPaise,
  });
  if (!res.already_paid) await afterPaid(invoiceId);
  return res;
}

async function afterPaid(invoiceId: string) {
  const admin = createAdminClient();
  const { data: inv } = await admin.from("invoices").select("*").eq("id", invoiceId).single<Invoice>();
  if (!inv) return;
  const { data: items } = await admin.from("invoice_items").select("deliverable_id").eq("invoice_id", invoiceId).not("deliverable_id", "is", null);
  const ids = (items ?? []).map((i) => i.deliverable_id as string);
  const { data: unlocked } = ids.length
    ? await admin.from("deliverables").select("title").in("id", ids).not("unlocked_at", "is", null)
    : { data: [] as { title: string }[] };
  const { data: client } = await admin.from("clients").select("name,email").eq("id", inv.client_id).single();
  const portal = await currentPortalUrl(inv.client_id);
  await Promise.allSettled([
    notifyUnlocked({ to: client?.email ?? null, clientName: client?.name ?? "", titles: (unlocked ?? []).map((u) => u.title), url: portal?.url ?? null }),
    notifyEditor(inv.editor_id, `Paid: ${inv.number} (${formatINR(inv.total_paise)})`, [`${client?.name ?? "A client"} paid invoice ${inv.number}.`], `/dashboard/invoices/${inv.id}`),
  ]);
}

/**
 * Retainer autopay: a Razorpay plan (per engagement amount) and a
 * subscription the client authorises once. Each successful charge arrives
 * as subscription.charged and opens a paid cycle.
 */
export async function startRetainerSubscription(engagementId: string) {
  const admin = createAdminClient();
  const { data: g } = await admin.from("engagements").select("*").eq("id", engagementId).single<Engagement>();
  if (!g || g.billing_type !== "retainer") throw new Error("Not a retainer.");
  if (g.status === "cancelled") throw new Error("This retainer is cancelled.");
  if (!g.retainer_amount_paise || g.retainer_amount_paise < 100) throw new Error("Set a monthly amount first.");
  const gw = await editorGateway(g.editor_id);
  if (!gw) throw new Error("Connect your Razorpay account in Settings → Payments first.");

  let planId = g.razorpay_plan_id;
  if (!planId) {
    const plan = await razorpay.createPlan(gw, { name: g.title.slice(0, 60), amount: g.retainer_amount_paise, period: "monthly", notes: { engagement_id: g.id } });
    planId = plan.id;
  }
  const { data: client } = await admin.from("clients").select("email").eq("id", g.client_id).single();
  const sub = await razorpay.createSubscription(gw, {
    planId,
    notes: { kind: "retainer", engagement_id: g.id, editor_id: g.editor_id },
    notifyEmail: env.isProd() ? (client?.email ?? undefined) : undefined,
  });
  await admin
    .from("engagements")
    .update({ razorpay_plan_id: planId, razorpay_subscription_id: sub.id, subscription_status: sub.status })
    .eq("id", g.id);
  return { subscriptionId: sub.id, shortUrl: sub.short_url ?? null };
}

export async function cancelRetainer(engagementId: string, actor: string, mode?: "finish_cycle" | "lock_immediately") {
  const admin = createAdminClient();
  const { data: g } = await admin.from("engagements").select("*").eq("id", engagementId).single<Engagement>();
  if (!g) throw new Error("Not found.");
  if (g.razorpay_subscription_id) {
    const gw = await editorGateway(g.editor_id);
    if (gw) {
      // Stop future charges now; the paid month is honoured (or not) by policy in SQL.
      await razorpay.cancelSubscription(gw, g.razorpay_subscription_id, false).catch((e) => console.error("[retainer.cancel]", e));
    }
  }
  await rpc("cancel_retainer", { p_engagement: engagementId, p_mode: mode ?? null, p_actor: actor });
}

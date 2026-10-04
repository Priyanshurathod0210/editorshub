import "server-only";
import { createAdminClient, rpc } from "../db/admin";
import { settleInvoice } from "../billing/billing";
import { recordPaymentEvent } from "./verify";
import { fulfilShopOrder } from "../shop/shop";
import { notifyEditor } from "../notifications/notify";

type Entity = Record<string, unknown> & { id: string };
export type RzpEvent = {
  event: string;
  payload: {
    payment?: { entity: Entity & { order_id?: string; amount?: number; status?: string; notes?: Record<string, string> } };
    order?: { entity: Entity & { amount_paid?: number; notes?: Record<string, string> } };
    subscription?: { entity: Entity & { status?: string; current_start?: number; current_end?: number; notes?: Record<string, string> } };
  };
};

const ts = (sec?: number) => (sec ? new Date(sec * 1000).toISOString() : null);

/**
 * Editor-account webhooks: invoice payments (backup to checkout verify),
 * shop orders, and retainer subscriptions. Every branch is idempotent, so
 * Razorpay's retries and our own checkout path can both land safely.
 */
export async function handleEditorEvent(editorId: string, evt: RzpEvent) {
  const admin = createAdminClient();
  const pay = evt.payload.payment?.entity;
  const order = evt.payload.order?.entity;
  const sub = evt.payload.subscription?.entity;

  if ((evt.event === "payment.captured" || evt.event === "order.paid") && (pay?.order_id || order?.id)) {
    const orderId = (order?.id ?? pay?.order_id) as string;
    const amount = (pay?.amount ?? order?.amount_paid) as number;
    const { data: inv } = await admin.from("invoices").select("id,status,editor_id").eq("razorpay_order_id", orderId).maybeSingle();
    if (inv && inv.editor_id === editorId && inv.status === "issued" && pay?.id) {
      await settleInvoice(inv.id, "razorpay", pay.id, amount);
      return "invoice.settled";
    }
    const { data: so } = await admin.from("orders").select("id,editor_id,status").eq("razorpay_order_id", orderId).maybeSingle();
    if (so && so.editor_id === editorId && so.status !== "paid" && pay?.id) {
      await fulfilShopOrder(so.id, pay.id, amount);
      return "shop.fulfilled";
    }
    return "ignored:no-match";
  }

  if (sub && sub.notes?.kind === "retainer") {
    const { data: g } = await admin.from("engagements").select("id,editor_id,status,title").eq("razorpay_subscription_id", sub.id).maybeSingle();
    if (!g || g.editor_id !== editorId) return "ignored:no-engagement";
    await admin.from("engagements").update({ subscription_status: sub.status ?? null }).eq("id", g.id);

    if (evt.event === "subscription.charged" && pay?.id) {
      await rpc("open_retainer_cycle", {
        p_engagement: g.id,
        p_start: ts(sub.current_start) ?? new Date().toISOString(),
        p_end: ts(sub.current_end),
        p_payment_ref: pay.id,
        p_amount_paise: pay.amount ?? 0,
        p_invoice: null,
      });
      return "retainer.cycle_opened";
    }
    if (evt.event === "subscription.pending" || evt.event === "subscription.halted") {
      await rpc("record_retainer_failure", { p_engagement: g.id, p_ref: pay?.id ?? evt.event });
      await notifyEditor(editorId, `Retainer payment failed: ${g.title}`, ["Razorpay couldn't charge your client this month. Approved videos will wait until the payment goes through."], `/dashboard/engagements/${g.id}`);
      return "retainer.failed";
    }
    if ((evt.event === "subscription.cancelled" || evt.event === "subscription.completed") && g.status !== "cancelled") {
      await rpc("cancel_retainer", { p_engagement: g.id, p_mode: null, p_actor: "razorpay" });
      return "retainer.cancelled";
    }
    return "retainer.status";
  }
  return "ignored";
}

/** Platform-account webhooks: editors paying for their Dailies plan. */
export async function handlePlatformEvent(evt: RzpEvent) {
  const admin = createAdminClient();
  const sub = evt.payload.subscription?.entity;
  if (!sub || sub.notes?.kind !== "platform") return "ignored";
  const { data: row } = await admin.from("editor_subscriptions").select("*").eq("razorpay_subscription_id", sub.id).maybeSingle();
  if (!row) return "ignored:unknown-sub";
  const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
  switch (evt.event) {
    case "subscription.activated":
    case "subscription.charged":
      patch.status = "active";
      patch.current_period_end = ts(sub.current_end);
      if (sub.notes?.plan_key) patch.plan_key = sub.notes.plan_key;
      break;
    case "subscription.pending":
    case "subscription.halted":
      patch.status = "past_due";
      break;
    case "subscription.cancelled":
    case "subscription.completed":
      patch.status = "cancelled";
      patch.current_period_end = ts(sub.current_end) ?? row.current_period_end;
      break;
    default:
      return "ignored";
  }
  await admin.from("editor_subscriptions").update(patch).eq("editor_id", row.editor_id);
  return `platform.${patch.status}`;
}

/** Returns false if we've already processed this event id (replay). */
export async function claimEvent(source: "webhook", eventId: string | null, editorId: string | null, evt: RzpEvent) {
  if (!eventId) return true;
  return recordPaymentEvent({ editorId, source, eventType: evt.event, externalId: eventId, payload: evt });
}

/** Processing failed: forget the event so Razorpay's retry is processed again. */
export async function releaseEvent(eventId: string | null) {
  if (!eventId) return;
  await createAdminClient().from("payment_events").delete().eq("source", "webhook").eq("external_id", eventId);
}

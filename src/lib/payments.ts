import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { razorpay, verifyPaymentSignature, type Gateway, type RzpPayment } from "@/lib/razorpay";

export type CheckoutProof = { orderId: string; paymentId: string; signature: string };

export type VerifyResult =
  | { ok: true; paymentId: string; amount: number }
  | { ok: false; reason: "bad_signature" | "order_mismatch" | "not_captured" | "amount_mismatch" | "currency" };

/**
 * Server-side proof that a checkout really paid THIS order in full.
 *   1. The order id must be the one we created for this invoice/order.
 *   2. HMAC(order_id|payment_id) must match with the gateway's secret.
 *   3. We fetch the payment from Razorpay ourselves (never trust the
 *      browser's numbers), capture it if only authorised, and check the
 *      captured amount equals what we expected.
 * `api` is injectable so tests can stand in for Razorpay.
 */
export async function verifyCheckout(
  gw: Gateway,
  expected: { orderId: string | null; amount: number },
  proof: CheckoutProof,
  api: { fetchPayment: (gw: Gateway, id: string) => Promise<RzpPayment>; capture: (gw: Gateway, id: string, amount: number) => Promise<RzpPayment> } = razorpay,
): Promise<VerifyResult> {
  if (!expected.orderId || proof.orderId !== expected.orderId) return { ok: false, reason: "order_mismatch" };
  if (!verifyPaymentSignature(gw.keySecret, proof.orderId, proof.paymentId, proof.signature)) return { ok: false, reason: "bad_signature" };
  let p: RzpPayment;
  try {
    p = await api.fetchPayment(gw, proof.paymentId);
  } catch {
    // Unknown payment id (or Razorpay unreachable): never unlock on doubt.
    return { ok: false, reason: "not_captured" };
  }
  if (p.order_id !== expected.orderId) return { ok: false, reason: "order_mismatch" };
  if (p.currency !== "INR") return { ok: false, reason: "currency" };
  if (p.status === "authorized") {
    try {
      p = await api.capture(gw, p.id, p.amount);
    } catch {
      return { ok: false, reason: "not_captured" };
    }
  }
  if (p.status !== "captured") return { ok: false, reason: "not_captured" };
  if (p.amount !== expected.amount) return { ok: false, reason: "amount_mismatch" };
  return { ok: true, paymentId: p.id, amount: p.amount };
}

/** Append-only audit of payment evidence. Duplicate external ids are ignored. */
export async function recordPaymentEvent(e: {
  editorId: string | null;
  source: "checkout" | "webhook" | "simulator" | "offline";
  eventType: string;
  externalId: string | null;
  invoiceId?: string | null;
  amount?: number | null;
  payload?: unknown;
}) {
  const { error } = await createAdminClient().from("payment_events").insert({
    editor_id: e.editorId,
    source: e.source,
    event_type: e.eventType,
    external_id: e.externalId,
    invoice_id: e.invoiceId ?? null,
    amount_paise: e.amount ?? null,
    payload: e.payload ?? {},
  });
  // 23505 = we've already seen this event (webhook replay). That's fine.
  if (error && error.code !== "23505") console.error("[payment_events]", error.message);
  return error?.code !== "23505";
}

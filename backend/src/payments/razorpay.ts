import "server-only";
import { createAdminClient } from "../db/admin";
import { decryptSecret, hmacSha256Hex, safeEqualHex } from "../security/crypto";
import { env } from "../config/env";

/**
 * Razorpay over plain REST (no SDK). Two kinds of gateway:
 *   - an editor's own account, for their client invoices, retainers and shop
 *     (money goes straight to the editor; the platform never holds it);
 *   - the platform account, for editors' platform subscriptions.
 */
export type Gateway = {
  keyId: string;
  keySecret: string;
  webhookSecret: string | null;
  source: "editor" | "platform";
};

const API = "https://api.razorpay.com/v1";

export function platformGateway(): Gateway | null {
  if (!env.razorpayKeyId() || !env.razorpayKeySecret()) return null;
  return {
    keyId: env.razorpayKeyId(),
    keySecret: env.razorpayKeySecret(),
    webhookSecret: env.razorpayWebhookSecret() || null,
    source: "platform",
  };
}

/**
 * The gateway that collects this editor's client money. Falls back to the
 * platform TEST account outside production so the flow can be exercised
 * before an editor connects their own keys.
 */
export async function editorGateway(editorId: string): Promise<Gateway | null> {
  const { data } = await createAdminClient()
    .from("editor_payment_accounts")
    .select("*")
    .eq("editor_id", editorId)
    .maybeSingle();
  if (data) {
    return {
      keyId: data.razorpay_key_id,
      keySecret: decryptSecret(data.razorpay_key_secret_enc),
      webhookSecret: data.razorpay_webhook_secret_enc ? decryptSecret(data.razorpay_webhook_secret_enc) : null,
      source: "editor",
    };
  }
  const p = platformGateway();
  if (p && !env.isProd() && p.keyId.startsWith("rzp_test_")) return p;
  return null;
}

async function call<T>(gw: Gateway, method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: {
      Authorization: "Basic " + Buffer.from(`${gw.keyId}:${gw.keySecret}`).toString("base64"),
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });
  const json = (await res.json().catch(() => ({}))) as { error?: { description?: string } } & T;
  if (!res.ok) throw new Error(`Razorpay ${method} ${path}: ${json.error?.description ?? res.status}`);
  return json;
}

export type RzpOrder = { id: string; amount: number; currency: string; status: string; receipt: string };
export type RzpPayment = { id: string; order_id: string | null; amount: number; currency: string; status: string; email?: string };
export type RzpSubscription = { id: string; status: string; short_url?: string; plan_id: string; current_start?: number; current_end?: number };

export const razorpay = {
  createOrder: (gw: Gateway, o: { amount: number; receipt: string; notes?: Record<string, string> }) =>
    call<RzpOrder>(gw, "POST", "/orders", { amount: o.amount, currency: "INR", receipt: o.receipt.slice(0, 40), notes: o.notes, payment_capture: 1 }),
  fetchPayment: (gw: Gateway, id: string) => call<RzpPayment>(gw, "GET", `/payments/${encodeURIComponent(id)}`),
  capture: (gw: Gateway, id: string, amount: number) =>
    call<RzpPayment>(gw, "POST", `/payments/${encodeURIComponent(id)}/capture`, { amount, currency: "INR" }),
  createPlan: (gw: Gateway, p: { name: string; amount: number; period: "monthly" | "yearly"; notes?: Record<string, string> }) =>
    call<{ id: string }>(gw, "POST", "/plans", {
      period: p.period, interval: 1, item: { name: p.name, amount: p.amount, currency: "INR" }, notes: p.notes,
    }),
  createSubscription: (gw: Gateway, s: { planId: string; totalCount?: number; notes?: Record<string, string>; notifyEmail?: string }) =>
    call<RzpSubscription>(gw, "POST", "/subscriptions", {
      plan_id: s.planId, total_count: s.totalCount ?? 120, customer_notify: 1, notes: s.notes,
      ...(s.notifyEmail ? { notify_info: { notify_email: s.notifyEmail } } : {}),
    }),
  cancelSubscription: (gw: Gateway, id: string, atCycleEnd: boolean) =>
    call<RzpSubscription>(gw, "POST", `/subscriptions/${encodeURIComponent(id)}/cancel`, { cancel_at_cycle_end: atCycleEnd ? 1 : 0 }),
};

// ---------------------------------------------------------------------------
// Signatures (pure; unit-tested in tests/unit/razorpay-signature.test.ts)
// ---------------------------------------------------------------------------

/** Checkout for an Order: HMAC_SHA256(order_id + "|" + payment_id, key_secret). */
export function verifyPaymentSignature(secret: string, orderId: string, paymentId: string, signature: string) {
  if (!secret || !orderId || !paymentId || !signature) return false;
  return safeEqualHex(hmacSha256Hex(secret, `${orderId}|${paymentId}`), signature);
}

/** Checkout for a Subscription: HMAC_SHA256(payment_id + "|" + subscription_id, key_secret). */
export function verifySubscriptionSignature(secret: string, paymentId: string, subscriptionId: string, signature: string) {
  if (!secret || !paymentId || !subscriptionId || !signature) return false;
  return safeEqualHex(hmacSha256Hex(secret, `${paymentId}|${subscriptionId}`), signature);
}

/** Webhooks: HMAC_SHA256(raw request body, webhook_secret) in X-Razorpay-Signature. */
export function verifyWebhookSignature(secret: string, rawBody: string, signature: string | null) {
  if (!secret || !signature) return false;
  return safeEqualHex(hmacSha256Hex(secret, rawBody), signature);
}

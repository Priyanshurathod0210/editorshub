import { describe, it, expect, vi } from "vitest";
import { createHmac } from "node:crypto";
import { verifyPaymentSignature, verifySubscriptionSignature, verifyWebhookSignature, type Gateway, type RzpPayment } from "@backend/payments/razorpay";
import { verifyCheckout } from "@backend/payments/verify";

const SECRET = "test_secret_abc123";
const gw: Gateway = { keyId: "rzp_test_x", keySecret: SECRET, webhookSecret: "whsec", source: "editor" };
const sign = (s: string, secret = SECRET) => createHmac("sha256", secret).update(s).digest("hex");

describe("Razorpay signatures", () => {
  it("accepts a genuine order signature and rejects tampering", () => {
    const sig = sign("order_1|pay_1");
    expect(verifyPaymentSignature(SECRET, "order_1", "pay_1", sig)).toBe(true);
    expect(verifyPaymentSignature(SECRET, "order_2", "pay_1", sig)).toBe(false); // swapped order
    expect(verifyPaymentSignature(SECRET, "order_1", "pay_9", sig)).toBe(false); // swapped payment
    expect(verifyPaymentSignature("wrong", "order_1", "pay_1", sig)).toBe(false); // wrong secret
    expect(verifyPaymentSignature(SECRET, "order_1", "pay_1", sig.slice(0, -1) + "0")).toBe(false);
    expect(verifyPaymentSignature(SECRET, "order_1", "pay_1", "")).toBe(false);
    expect(verifyPaymentSignature(SECRET, "order_1", "pay_1", "not-hex!")).toBe(false);
  });

  it("subscription signatures use payment_id|subscription_id order", () => {
    expect(verifySubscriptionSignature(SECRET, "pay_1", "sub_1", sign("pay_1|sub_1"))).toBe(true);
    expect(verifySubscriptionSignature(SECRET, "pay_1", "sub_1", sign("sub_1|pay_1"))).toBe(false);
  });

  it("webhook signature covers the exact raw body", () => {
    const body = JSON.stringify({ event: "payment.captured", payload: { payment: { entity: { id: "pay_1", amount: 100 } } } });
    const sig = sign(body, "whsec");
    expect(verifyWebhookSignature("whsec", body, sig)).toBe(true);
    expect(verifyWebhookSignature("whsec", body.replace("100", "999"), sig)).toBe(false); // amount edited in transit
    expect(verifyWebhookSignature("whsec", body + " ", sig)).toBe(false); // re-serialised body
    expect(verifyWebhookSignature("whsec", body, null)).toBe(false);
  });
});

describe("verifyCheckout", () => {
  const payment = (over: Partial<RzpPayment> = {}): RzpPayment => ({ id: "pay_1", order_id: "order_1", amount: 450000, currency: "INR", status: "captured", ...over });
  const api = (p: RzpPayment) => ({ fetchPayment: vi.fn(async () => p), capture: vi.fn(async () => ({ ...p, status: "captured" })) });
  const proof = { orderId: "order_1", paymentId: "pay_1", signature: sign("order_1|pay_1") };

  it("passes a genuine, fully captured payment", async () => {
    expect(await verifyCheckout(gw, { orderId: "order_1", amount: 450000 }, proof, api(payment()))).toEqual({ ok: true, paymentId: "pay_1", amount: 450000 });
  });

  it("rejects a forged signature without calling Razorpay", async () => {
    const a = api(payment());
    const r = await verifyCheckout(gw, { orderId: "order_1", amount: 450000 }, { ...proof, signature: sign("order_1|pay_1", "attacker") }, a);
    expect(r).toEqual({ ok: false, reason: "bad_signature" });
    expect(a.fetchPayment).not.toHaveBeenCalled();
  });

  it("rejects a valid payment for a different (cheaper) order", async () => {
    const other = { orderId: "order_cheap", paymentId: "pay_1", signature: sign("order_cheap|pay_1") };
    expect(await verifyCheckout(gw, { orderId: "order_1", amount: 450000 }, other, api(payment({ order_id: "order_cheap" })))).toEqual({ ok: false, reason: "order_mismatch" });
  });

  it("rejects when Razorpay says the payment belongs to another order", async () => {
    expect(await verifyCheckout(gw, { orderId: "order_1", amount: 450000 }, proof, api(payment({ order_id: "order_x" })))).toEqual({ ok: false, reason: "order_mismatch" });
  });

  it("rejects a partial amount", async () => {
    expect(await verifyCheckout(gw, { orderId: "order_1", amount: 450000 }, proof, api(payment({ amount: 100 })))).toEqual({ ok: false, reason: "amount_mismatch" });
  });

  it("captures an authorised payment, then accepts", async () => {
    const a = api(payment({ status: "authorized" }));
    expect((await verifyCheckout(gw, { orderId: "order_1", amount: 450000 }, proof, a)).ok).toBe(true);
    expect(a.capture).toHaveBeenCalledWith(gw, "pay_1", 450000);
  });

  it("rejects failed payments", async () => {
    expect(await verifyCheckout(gw, { orderId: "order_1", amount: 450000 }, proof, api(payment({ status: "failed" })))).toEqual({ ok: false, reason: "not_captured" });
  });

  it("rejects a correctly signed but non-existent payment id (Razorpay 404)", async () => {
    const a = { fetchPayment: vi.fn(async () => { throw new Error("Razorpay GET: The id provided does not exist"); }), capture: vi.fn() };
    const forged = { orderId: "order_1", paymentId: "pay_fake", signature: sign("order_1|pay_fake") };
    expect(await verifyCheckout(gw, { orderId: "order_1", amount: 450000 }, forged, a)).toEqual({ ok: false, reason: "not_captured" });
  });

  it("rejects when no order was ever created for the invoice", async () => {
    expect(await verifyCheckout(gw, { orderId: null, amount: 450000 }, proof, api(payment()))).toEqual({ ok: false, reason: "order_mismatch" });
  });
});

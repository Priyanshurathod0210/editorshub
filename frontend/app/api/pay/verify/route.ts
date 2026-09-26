import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { portalInvoice, resolvePortal } from "@backend/delivery/portal";
import { editorGateway } from "@backend/payments/razorpay";
import { recordPaymentEvent, verifyCheckout } from "@backend/payments/verify";
import { settleInvoice } from "@backend/billing/billing";
import type { Invoice } from "@backend/db/types";

const body = z.object({
  token: z.string(),
  invoiceId: z.string().uuid(),
  razorpay_order_id: z.string().min(1).max(64),
  razorpay_payment_id: z.string().min(1).max(64),
  razorpay_signature: z.string().min(1).max(256),
});

/** Checkout success handler. Unlocks only after server-side proof of payment. */
export async function POST(req: NextRequest) {
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Bad request." }, { status: 400 });
  const d = parsed.data;
  const s = await resolvePortal(d.token);
  if ("error" in s) return NextResponse.json({ error: "Link expired." }, { status: 401 });
  const inv = (await portalInvoice(s, d.invoiceId)) as Invoice | null;
  if (!inv) return NextResponse.json({ error: "Invoice not found." }, { status: 404 });
  if (inv.status === "paid") return NextResponse.json({ ok: true, already: true });

  const gw = await editorGateway(s.editor.id);
  if (!gw) return NextResponse.json({ error: "Payments not configured." }, { status: 503 });

  const v = await verifyCheckout(gw, { orderId: inv.razorpay_order_id, amount: inv.total_paise }, {
    orderId: d.razorpay_order_id,
    paymentId: d.razorpay_payment_id,
    signature: d.razorpay_signature,
  });
  if (!v.ok) {
    await recordPaymentEvent({ editorId: s.editor.id, source: "checkout", eventType: `rejected:${v.reason}`, externalId: null, invoiceId: inv.id, payload: { order: d.razorpay_order_id, payment: d.razorpay_payment_id } });
    return NextResponse.json({ error: "We couldn't verify that payment. If money left your account, it will be matched automatically or refunded by Razorpay." }, { status: 400 });
  }

  await recordPaymentEvent({ editorId: s.editor.id, source: "checkout", eventType: "payment.verified", externalId: v.paymentId, invoiceId: inv.id, amount: v.amount });
  await settleInvoice(inv.id, "razorpay", v.paymentId, v.amount);
  return NextResponse.json({ ok: true });
}

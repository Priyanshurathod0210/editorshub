import { NextResponse, type NextRequest } from "next/server";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { createAdminClient } from "@backend/db/admin";
import { editorGateway } from "@backend/payments/razorpay";
import { recordPaymentEvent, verifyCheckout } from "@backend/payments/verify";
import { fulfilShopOrder } from "@backend/shop/shop";
import { env } from "@backend/config/env";

const body = z.object({
  internalOrderId: z.string().uuid(),
  razorpay_order_id: z.string().max(64).optional(),
  razorpay_payment_id: z.string().max(64).optional(),
  razorpay_signature: z.string().max(256).optional(),
  simulate: z.boolean().optional(),
});

export async function POST(req: NextRequest) {
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Bad request." }, { status: 400 });
  const d = parsed.data;
  const admin = createAdminClient();
  const { data: o } = await admin.from("orders").select("*").eq("id", d.internalOrderId).maybeSingle();
  if (!o) return NextResponse.json({ error: "Order not found." }, { status: 404 });
  if (o.status === "paid") return NextResponse.json({ ok: true, already: true });

  if (d.simulate) {
    if (!env.simulatorEnabled()) return NextResponse.json({ error: "Not found" }, { status: 404 });
    const pid = `sim_${randomUUID().replace(/-/g, "").slice(0, 14)}`;
    const r = await fulfilShopOrder(o.id, pid, o.amount_paise);
    return NextResponse.json({ ok: true, downloadUrl: r.already ? null : r.url });
  }

  const gw = await editorGateway(o.editor_id);
  if (!gw) return NextResponse.json({ error: "Payments not configured." }, { status: 503 });
  const v = await verifyCheckout(gw, { orderId: o.razorpay_order_id, amount: o.amount_paise }, {
    orderId: d.razorpay_order_id ?? "",
    paymentId: d.razorpay_payment_id ?? "",
    signature: d.razorpay_signature ?? "",
  });
  if (!v.ok) {
    await recordPaymentEvent({ editorId: o.editor_id, source: "checkout", eventType: `shop.rejected:${v.reason}`, externalId: null });
    return NextResponse.json({ error: "We couldn't verify that payment." }, { status: 400 });
  }
  const r = await fulfilShopOrder(o.id, v.paymentId, v.amount);
  return NextResponse.json({ ok: true, downloadUrl: r.already ? null : r.url });
}

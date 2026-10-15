import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@backend/db/admin";
import { editorGateway, razorpay } from "@backend/payments/razorpay";
import { clientIp, rateLimit } from "@backend/security/rate-limit";
import { planFor } from "@/server/auth";
import { env } from "@backend/config/env";
import { SHOP_ENABLED, SHOP_SOON_MESSAGE } from "@backend/config/features";

const body = z.object({ productId: z.string().uuid(), email: z.string().trim().email().max(200), name: z.string().trim().max(100).optional() });

/** Buyer starts checkout for a shop product. Price comes from the DB, never the browser. */
export async function POST(req: NextRequest) {
  // Switched off: no new orders. Orders already paid still verify and download.
  if (!SHOP_ENABLED) return NextResponse.json({ error: SHOP_SOON_MESSAGE }, { status: 503 });
  if (!rateLimit(`shop:${clientIp(req.headers)}`, 20, 10 * 60_000)) return NextResponse.json({ error: "Slow down a little." }, { status: 429 });
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Enter a valid email." }, { status: 400 });
  const admin = createAdminClient();
  const { data: p } = await admin.from("products").select("*, editors(id, display_name, published, suspended, shop_enabled)").eq("id", parsed.data.productId).maybeSingle();
  const e = p?.editors as { id: string; display_name: string; published: boolean; suspended: boolean; shop_enabled: boolean } | undefined;
  if (!p || !p.published || !p.file_path || !e?.published || e.suspended || !e.shop_enabled) return NextResponse.json({ error: "This product isn't available." }, { status: 404 });
  const plan = await planFor(e.id);
  if (!plan.active || !plan.features.shop) return NextResponse.json({ error: "This shop is closed right now." }, { status: 404 });

  const { data: order, error } = await admin
    .from("orders")
    .insert({ editor_id: e.id, product_id: p.id, buyer_email: parsed.data.email.toLowerCase(), buyer_name: parsed.data.name ?? null, amount_paise: p.price_paise })
    .select("id")
    .single();
  if (error) return NextResponse.json({ error: "Couldn't start checkout." }, { status: 500 });

  const gw = await editorGateway(e.id);
  if (!gw) return NextResponse.json({ error: "Online payment isn't set up for this shop yet.", simulator: env.simulatorEnabled(), orderId: order.id }, { status: 503 });
  const rzp = await razorpay.createOrder(gw, { amount: p.price_paise, receipt: `shop-${order.id.slice(0, 8)}`, notes: { kind: "shop", order_id: order.id, editor_id: e.id } });
  await admin.from("orders").update({ razorpay_order_id: rzp.id }).eq("id", order.id);
  return NextResponse.json({
    keyId: gw.keyId,
    orderId: rzp.id,
    internalOrderId: order.id,
    amount: p.price_paise,
    currency: "INR",
    name: e.display_name,
    description: p.title,
    prefill: { email: parsed.data.email, name: parsed.data.name },
  });
}

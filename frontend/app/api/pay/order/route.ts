import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { portalInvoice, resolvePortal } from "@backend/delivery/portal";
import { editorGateway, razorpay } from "@backend/payments/razorpay";
import { createAdminClient } from "@backend/db/admin";
import { env } from "@backend/config/env";
import type { Invoice } from "@backend/db/types";

const body = z.object({ token: z.string(), invoiceId: z.string().uuid() });

/** Creates (or reuses) the Razorpay order for an issued invoice. */
export async function POST(req: NextRequest) {
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Bad request." }, { status: 400 });
  const s = await resolvePortal(parsed.data.token);
  if ("error" in s) return NextResponse.json({ error: "This link has expired. Ask your editor for a new one." }, { status: 401 });
  const inv = (await portalInvoice(s, parsed.data.invoiceId)) as Invoice | null;
  if (!inv) return NextResponse.json({ error: "Invoice not found." }, { status: 404 });
  if (inv.status === "paid") return NextResponse.json({ error: "Already paid." }, { status: 409 });
  if (inv.status !== "issued") return NextResponse.json({ error: "This invoice can't be paid." }, { status: 409 });

  const gw = await editorGateway(s.editor.id);
  if (!gw) {
    return NextResponse.json(
      { error: "Online payment isn't set up for this editor yet.", simulator: env.simulatorEnabled() },
      { status: 503 },
    );
  }

  let orderId = inv.razorpay_order_id;
  if (!orderId) {
    const order = await razorpay.createOrder(gw, {
      amount: inv.total_paise,
      receipt: inv.number,
      notes: { kind: "invoice", invoice_id: inv.id, editor_id: inv.editor_id },
    });
    orderId = order.id;
    // Only set if still unset, so two tabs can't create two live orders.
    const { data } = await createAdminClient()
      .from("invoices")
      .update({ razorpay_order_id: orderId })
      .eq("id", inv.id)
      .is("razorpay_order_id", null)
      .select("razorpay_order_id")
      .maybeSingle();
    if (!data) {
      const { data: again } = await createAdminClient().from("invoices").select("razorpay_order_id").eq("id", inv.id).single();
      orderId = again!.razorpay_order_id;
    }
  }

  return NextResponse.json({
    keyId: gw.keyId,
    orderId,
    amount: inv.total_paise,
    currency: "INR",
    name: s.editor.display_name,
    description: `Invoice ${inv.number}`,
    prefill: { name: s.client.name, email: s.client.email ?? undefined, contact: s.client.phone ?? undefined },
  });
}

import { NextResponse, type NextRequest } from "next/server";
import { editorGateway, verifyWebhookSignature } from "@backend/payments/razorpay";
import { claimEvent, releaseEvent, handleEditorEvent, type RzpEvent } from "@backend/payments/webhooks";

/**
 * Webhook for an editor's own Razorpay account. The editor pastes
 * https://<app>/api/webhooks/razorpay/<editorId> into their Razorpay
 * dashboard with the webhook secret they saved in Settings → Payments.
 */
export async function POST(req: NextRequest, ctx: RouteContext<"/api/webhooks/razorpay/[editorId]">) {
  const { editorId } = await ctx.params;
  if (!/^[0-9a-f-]{36}$/.test(editorId)) return NextResponse.json({ error: "not found" }, { status: 404 });
  const raw = await req.text();
  const gw = await editorGateway(editorId);
  if (!gw?.webhookSecret) return NextResponse.json({ error: "webhook not configured" }, { status: 400 });
  if (!verifyWebhookSignature(gw.webhookSecret, raw, req.headers.get("x-razorpay-signature"))) {
    return NextResponse.json({ error: "bad signature" }, { status: 401 });
  }
  const evt = JSON.parse(raw) as RzpEvent;
  const eventId = req.headers.get("x-razorpay-event-id");
  const fresh = await claimEvent("webhook", eventId, editorId, evt);
  if (!fresh) return NextResponse.json({ ok: true, duplicate: true });
  try {
    const result = await handleEditorEvent(editorId, evt);
    return NextResponse.json({ ok: true, result });
  } catch (e) {
    console.error("[webhook:editor]", editorId, evt.event, e);
    // 500 makes Razorpay retry; the handlers are idempotent.
    await releaseEvent(eventId);
    return NextResponse.json({ error: "processing failed" }, { status: 500 });
  }
}

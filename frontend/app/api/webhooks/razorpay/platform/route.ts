import { NextResponse, type NextRequest } from "next/server";
import { platformGateway, verifyWebhookSignature } from "@backend/payments/razorpay";
import { claimEvent, releaseEvent, handlePlatformEvent, type RzpEvent } from "@backend/payments/webhooks";

/** Webhook for the platform's own Razorpay account (editor plan billing). */
export async function POST(req: NextRequest) {
  const raw = await req.text();
  const gw = platformGateway();
  if (!gw?.webhookSecret) return NextResponse.json({ error: "webhook not configured" }, { status: 400 });
  if (!verifyWebhookSignature(gw.webhookSecret, raw, req.headers.get("x-razorpay-signature"))) {
    return NextResponse.json({ error: "bad signature" }, { status: 401 });
  }
  const evt = JSON.parse(raw) as RzpEvent;
  const eventId = req.headers.get("x-razorpay-event-id");
  const fresh = await claimEvent("webhook", eventId, null, evt);
  if (!fresh) return NextResponse.json({ ok: true, duplicate: true });
  try {
    return NextResponse.json({ ok: true, result: await handlePlatformEvent(evt) });
  } catch (e) {
    console.error("[webhook:platform]", evt.event, e);
    await releaseEvent(eventId);
    return NextResponse.json({ error: "processing failed" }, { status: 500 });
  }
}

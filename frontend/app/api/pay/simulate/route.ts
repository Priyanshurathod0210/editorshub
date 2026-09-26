import { randomUUID } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { env } from "@backend/config/env";
import { portalInvoice, resolvePortal } from "@backend/delivery/portal";
import { recordPaymentEvent } from "@backend/payments/verify";
import { settleInvoice } from "@backend/billing/billing";
import type { Invoice } from "@backend/db/types";

/**
 * DEVELOPMENT ONLY. Pays an invoice without Razorpay so the full
 * approve → invoice → pay → unlock loop can be clicked through before test
 * keys exist. Returns 404 in production or when PAYMENTS_SIMULATOR != 1.
 */
export async function POST(req: NextRequest) {
  if (!env.simulatorEnabled()) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const parsed = z.object({ token: z.string(), invoiceId: z.string().uuid() }).safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Bad request." }, { status: 400 });
  const s = await resolvePortal(parsed.data.token);
  if ("error" in s) return NextResponse.json({ error: "Link expired." }, { status: 401 });
  const inv = (await portalInvoice(s, parsed.data.invoiceId)) as Invoice | null;
  if (!inv || inv.status !== "issued") return NextResponse.json({ error: "Not payable." }, { status: 409 });
  const pid = `sim_${randomUUID().replace(/-/g, "").slice(0, 14)}`;
  await recordPaymentEvent({ editorId: s.editor.id, source: "simulator", eventType: "payment.simulated", externalId: pid, invoiceId: inv.id, amount: inv.total_paise });
  await settleInvoice(inv.id, "simulator", pid, inv.total_paise);
  return NextResponse.json({ ok: true });
}

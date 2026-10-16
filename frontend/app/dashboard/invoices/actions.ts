"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireEditor } from "@/server/auth";
import { attempt, optStr, str } from "@/server/actions";
import { rpc } from "@backend/db/admin";
import { rupeesToPaise } from "@backend/domain/money";
import { sendInvoiceEmail, settleInvoice } from "@backend/billing/billing";
import { recordPaymentEvent } from "@backend/payments/verify";
import type { ActionResult } from "@/components/action-form";
import type { Invoice } from "@backend/db/types";

async function owned(id: string) {
  const ctx = await requireEditor();
  const { data } = await ctx.supabase.from("invoices").select("*").eq("id", id).maybeSingle<Invoice>();
  if (!data) throw new Error("Invoice not found.");
  return { ...ctx, inv: data };
}

export async function markPaidOffline(id: string, _: ActionResult, fd: FormData): Promise<ActionResult> {
  return attempt(async () => {
    const { inv, editor, user } = await owned(id);
    if (inv.status !== "issued") throw new Error("Only open invoices can be marked paid.");
    await recordPaymentEvent({ editorId: editor.id, source: "offline", eventType: "invoice.paid_offline", externalId: null, invoiceId: inv.id, amount: inv.total_paise, payload: { by: user.id, note: optStr(fd, "note", 300) } });
    await settleInvoice(inv.id, "offline", null, null);
    // Every screen that shows this invoice (list, invoice, its videos) reads the same row.
    revalidatePath("/dashboard", "layout");
    return "Marked paid. Linked videos are unlocked for your client.";
  });
}

export async function voidInvoice(id: string, _: ActionResult): Promise<ActionResult> {
  return attempt(async () => {
    const { inv, user } = await owned(id);
    await rpc("void_invoice", { p_invoice: inv.id, p_actor: `editor:${user.id}` });
    revalidatePath("/dashboard", "layout");
    return "Voided. Its videos can go on a new invoice.";
  });
}

export async function resendInvoice(id: string, _: ActionResult): Promise<ActionResult> {
  return attempt(async () => {
    const { inv } = await owned(id);
    if (inv.status !== "issued") throw new Error("Only open invoices can be sent.");
    await sendInvoiceEmail(inv.id);
    return "Sent (in development, only to allow-listed addresses).";
  });
}

/** A free-form invoice not tied to videos (e.g. a deposit, travel costs). */
export async function createManualInvoice(_: ActionResult, fd: FormData): Promise<ActionResult> {
  let dest: string | null = null;
  const res = await attempt(async () => {
    const { supabase, editor } = await requireEditor();
    const clientId = str(fd, "client_id");
    const { data: client } = await supabase.from("clients").select("id").eq("id", clientId).maybeSingle();
    if (!client) throw new Error("Pick a client.");
    const lines = str(fd, "items", 4000).split("\n").map((l) => l.trim()).filter(Boolean);
    const items = lines.map((l) => {
      const [desc, amt] = l.split("|").map((x) => x.trim());
      const paise = rupeesToPaise(amt ?? "");
      if (!desc || paise === null) throw new Error(`Couldn't read "${l}". Use: Description | amount`);
      return { description: desc.slice(0, 200), amount_paise: paise };
    });
    if (items.length === 0) throw new Error("Add at least one line.");
    const tax = fd.get("tax") ? rupeesToPaise(fd.get("tax")) : 0;
    if (tax === null) throw new Error("Tax must be an amount.");
    const id = await rpc<string>("create_invoice", {
      p_editor: editor.id,
      p_client: clientId,
      p_engagement: null,
      p_kind: "manual",
      p_items: items,
      p_notes: optStr(fd, "notes", 1000),
      p_due_days: Number(str(fd, "due_days")) || 7,
      p_tax_paise: tax,
    });
    if (fd.get("send") === "on") await sendInvoiceEmail(id);
    dest = `/dashboard/invoices/${id}`;
  });
  if (dest) redirect(dest);
  return res;
}

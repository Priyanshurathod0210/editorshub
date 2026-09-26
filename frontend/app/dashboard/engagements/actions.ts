"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireEditor, requireFeature } from "@/server/auth";
import { attempt, check, optStr, str } from "@/server/actions";
import { rupeesToPaise } from "@backend/domain/money";
import { rpc } from "@backend/db/admin";
import { cancelRetainer, sendInvoiceEmail, startRetainerSubscription } from "@backend/billing/billing";
import type { ActionResult } from "@/components/action-form";
import type { Deliverable, Engagement } from "@backend/db/types";

/** Engagement owned by the signed-in editor (RLS enforces it). */
async function owned(engagementId: string) {
  const ctx = await requireEditor();
  const { data } = await ctx.supabase.from("engagements").select("*").eq("id", engagementId).maybeSingle<Engagement>();
  if (!data) throw new Error("Project not found.");
  return { ...ctx, g: data };
}

export async function createDeliverable(engagementId: string, _: ActionResult, fd: FormData): Promise<ActionResult> {
  let dest: string | null = null;
  const res = await attempt(async () => {
    const { supabase, editor, g } = await owned(engagementId);
    await requireFeature(editor.id, "client_delivery");
    if (g.status === "cancelled") throw new Error("This project is cancelled.");
    const price = fd.get("price") ? rupeesToPaise(fd.get("price")) : 0;
    if (price === null) throw new Error("Price must be a number like 3000 or 2999.50.");
    const { data, error } = await supabase
      .from("deliverables")
      .insert({ editor_id: editor.id, engagement_id: g.id, client_id: g.client_id, title: str(fd, "title", 140) || "Untitled cut", description: optStr(fd, "description", 2000), price_paise: price })
      .select("id")
      .single();
    check(error);
    dest = `/dashboard/deliverables/${data!.id}`;
  });
  if (dest) redirect(dest);
  return res;
}

export async function createBatchInvoice(engagementId: string, _: ActionResult, fd: FormData): Promise<ActionResult> {
  let dest: string | null = null;
  const res = await attempt(async () => {
    const { supabase, editor, g } = await owned(engagementId);
    const ids = fd.getAll("d").map(String);
    if (ids.length === 0) throw new Error("Tick at least one video to bill.");
    const { data } = await supabase.from("deliverables").select("id,title,price_paise,unlocked_at").in("id", ids).eq("engagement_id", g.id);
    const rows = (data ?? []) as Pick<Deliverable, "id" | "title" | "price_paise" | "unlocked_at">[];
    if (rows.length !== ids.length) throw new Error("Some videos weren't found.");
    const invoiceId = await rpc<string>("create_invoice", {
      p_editor: editor.id,
      p_client: g.client_id,
      p_engagement: g.id,
      p_kind: "batch",
      p_items: rows.map((r) => ({ deliverable_id: r.id, description: r.title, amount_paise: r.price_paise })),
      p_notes: optStr(fd, "notes", 1000),
      p_due_days: 7,
      p_tax_paise: 0,
    });
    await sendInvoiceEmail(invoiceId);
    dest = `/dashboard/invoices/${invoiceId}`;
  });
  if (dest) redirect(dest);
  return res;
}

export async function issueRetainerInvoice(engagementId: string, _: ActionResult): Promise<ActionResult> {
  let dest: string | null = null;
  const res = await attempt(async () => {
    const { editor, g } = await owned(engagementId);
    if (g.billing_type !== "retainer") throw new Error("Not a retainer.");
    const invoiceId = await rpc<string>("create_invoice", {
      p_editor: editor.id,
      p_client: g.client_id,
      p_engagement: g.id,
      p_kind: "retainer_cycle",
      p_items: [{ description: `${g.title}: monthly retainer`, amount_paise: g.retainer_amount_paise }],
      p_notes: null,
      p_due_days: 5,
      p_tax_paise: 0,
    });
    await sendInvoiceEmail(invoiceId);
    dest = `/dashboard/invoices/${invoiceId}`;
  });
  if (dest) redirect(dest);
  return res;
}

export async function startAutopay(engagementId: string, _: ActionResult): Promise<ActionResult> {
  return attempt(async () => {
    const { g } = await owned(engagementId);
    const r = await startRetainerSubscription(g.id);
    revalidatePath(`/dashboard/engagements/${g.id}`);
    return r.shortUrl ? `Autopay created. Your client authorises it here: ${r.shortUrl}` : "Autopay created. Razorpay will email your client to authorise it.";
  });
}

export async function recordOfflineRetainerPayment(engagementId: string, _: ActionResult): Promise<ActionResult> {
  return attempt(async () => {
    const { supabase, g } = await owned(engagementId);
    if (g.billing_type !== "retainer") throw new Error("Not a retainer.");
    const { data: last } = await supabase.from("retainer_cycles").select("period_end").eq("engagement_id", g.id).in("status", ["paid", "closed"]).order("period_end", { ascending: false }).limit(1).maybeSingle();
    const start = last && new Date(last.period_end) > new Date() ? last.period_end : new Date().toISOString();
    await rpc("open_retainer_cycle", {
      p_engagement: g.id,
      p_start: start,
      p_end: null,
      p_payment_ref: `offline:${randomUUID()}`,
      p_amount_paise: g.retainer_amount_paise,
      p_invoice: null,
    });
    revalidatePath(`/dashboard/engagements/${g.id}`);
    return "Month recorded as paid. Approved videos waiting for a slot are now unlocked.";
  });
}

export async function cancelRetainerAction(engagementId: string, _: ActionResult, fd: FormData): Promise<ActionResult> {
  return attempt(async () => {
    const { g, user } = await owned(engagementId);
    const mode = str(fd, "mode");
    await cancelRetainer(g.id, `editor:${user.id}`, mode === "lock_immediately" || mode === "finish_cycle" ? mode : undefined);
    revalidatePath(`/dashboard/engagements/${g.id}`);
    return "Retainer cancelled.";
  });
}

export async function updateEngagement(engagementId: string, _: ActionResult, fd: FormData): Promise<ActionResult> {
  return attempt(async () => {
    const { supabase, g } = await owned(engagementId);
    const patch: Record<string, unknown> = { title: str(fd, "title", 120) || g.title };
    const status = str(fd, "status");
    if (["active", "paused", "completed"].includes(status) && g.status !== "cancelled") patch.status = status;
    if (g.billing_type === "retainer") {
      const slots = Number(str(fd, "slots_per_cycle"));
      patch.slots_per_cycle = slots > 0 ? slots : null;
      patch.overage_price_paise = rupeesToPaise(fd.get("overage_price"));
      for (const k of ["overage_policy", "rollover_policy", "cancel_policy"]) patch[k] = str(fd, k) || null;
    }
    const { error } = await supabase.from("engagements").update(patch).eq("id", g.id);
    check(error);
    revalidatePath(`/dashboard/engagements/${g.id}`);
  });
}

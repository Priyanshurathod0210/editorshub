"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { requireEditor, requireFeature } from "@/server/auth";
import { attempt, check, optStr, str } from "@/server/actions";
import { rupeesToPaise } from "@backend/domain/money";
import { rpc } from "@backend/db/admin";
import type { ActionResult } from "@/components/action-form";
import type { Deliverable } from "@backend/db/types";
import { rateLimit } from "@backend/security/rate-limit";
import { createAdminClient } from "@backend/db/admin";
import { currentPortalUrl } from "@backend/delivery/portal";
import { sendMail } from "@backend/notifications/email";
import { storage } from "@backend/storage";
import { kickWorker } from "@backend/delivery/worker-kick";
import { sendInvoiceEmail } from "@backend/billing/billing";

async function owned(id: string) {
  const ctx = await requireEditor();
  const { data } = await ctx.supabase.from("deliverables").select("*").eq("id", id).maybeSingle<Deliverable>();
  if (!data) throw new Error("Video not found.");
  return { ...ctx, d: data };
}

/** Called by the browser after it finished uploading the master to Storage. */
export async function registerVersion(deliverableId: string, path: string, _claimedBytes: number, notes: string | null): Promise<ActionResult> {
  return attempt(async () => {
    const { editor, d } = await owned(deliverableId);
    await requireFeature(editor.id, "client_delivery");
    // The upload route only mints paths under <editor>/<deliverable>/; refuse anything else.
    if (!path.startsWith(`${editor.id}/${d.id}/`) || path.includes("..")) throw new Error("Unexpected upload path.");
    // Record the size storage reports, not the size the browser claims (it counts toward the plan).
    const stored = await storage().head("masters", path);
    if (!stored) throw new Error("The upload didn't arrive. Try uploading again.");
    await rpc("register_version", { p_deliverable: d.id, p_master_path: path, p_bytes: stored.size, p_notes: notes?.slice(0, 2000) ?? null });
    after(kickWorker);
    revalidatePath(`/dashboard/deliverables/${d.id}`);
    return "Uploaded. Watermarking the preview now.";
  });
}

export async function addEditorComment(deliverableId: string, versionId: string | null, _: ActionResult, fd: FormData): Promise<ActionResult> {
  return attempt(async () => {
    const { supabase, editor, d } = await owned(deliverableId);
    const body = str(fd, "body", 4000);
    if (!body) throw new Error("Write something first.");
    const ts = Number(fd.get("timestamp_seconds"));
    const { error } = await supabase.from("comments").insert({
      editor_id: editor.id,
      deliverable_id: d.id,
      version_id: versionId,
      parent_id: optStr(fd, "parent_id", 40),
      author_type: "editor",
      author_name: editor.display_name,
      timestamp_seconds: Number.isFinite(ts) && fd.get("timestamp_seconds") !== null ? Math.max(0, ts) : null,
      body,
    });
    check(error);
    // Tell the client (batched: one email per video per 15 minutes).
    if (rateLimit(`reply-mail:${d.id}`, 1, 15 * 60_000)) {
      const { data: client } = await createAdminClient().from("clients").select("name,email").eq("id", d.client_id).single();
      const portal = await currentPortalUrl(d.client_id);
      if (client?.email && portal) {
        await sendMail({ to: client.email, replyTo: editor.contact_email ?? undefined, subject: `${editor.display_name} replied on ${d.title}`, heading: `New note on ${d.title}`, lines: [`${editor.display_name}: "${body.slice(0, 300)}"`], cta: { label: "Open the cut", url: `${portal.url}/d/${d.id}` } }).catch(() => {});
      }
    }
    revalidatePath(`/dashboard/deliverables/${d.id}`);
    return "Added.";
  });
}

export async function resolveComment(deliverableId: string, commentId: string, resolved: boolean) {
  const { supabase } = await owned(deliverableId);
  await supabase.from("comments").update({ resolved }).eq("id", commentId).eq("deliverable_id", deliverableId);
  revalidatePath(`/dashboard/deliverables/${deliverableId}`);
}

export async function updateDeliverable(deliverableId: string, _: ActionResult, fd: FormData): Promise<ActionResult> {
  return attempt(async () => {
    const { supabase, d } = await owned(deliverableId);
    const price = fd.get("price") ? rupeesToPaise(fd.get("price")) : 0;
    if (price === null) throw new Error("Price must be a number.");
    const { error } = await supabase
      .from("deliverables")
      .update({ title: str(fd, "title", 140) || d.title, description: optStr(fd, "description", 2000), price_paise: price })
      .eq("id", d.id);
    if (error?.message.includes("price is locked")) throw new Error("The price is locked because this video is on an invoice. Void the invoice to change it.");
    check(error);
    revalidatePath(`/dashboard/deliverables/${d.id}`);
  });
}

export async function deleteDeliverable(deliverableId: string) {
  const { supabase, d } = await owned(deliverableId);
  const { error } = await supabase.from("deliverables").delete().eq("id", d.id);
  if (error) throw new Error(error.message);
  redirect(`/dashboard/engagements/${d.engagement_id}`);
}

/**
 * A cheap fingerprint of a video's notes and status, polled by the review
 * page so new client feedback shows up without a manual reload (and without
 * re-rendering the player, which would restart playback).
 */
export async function reviewStamp(deliverableId: string): Promise<string> {
  const { supabase, d } = await owned(deliverableId);
  const { data } = await supabase.from("comments").select("id,resolved").eq("deliverable_id", d.id);
  const rows = (data ?? []) as { id: string; resolved: boolean }[];
  return `${d.status}:${rows.length}:${rows.filter((r) => r.resolved).length}`;
}

/**
 * "Create invoice" on an approved video's page, for when it has none open:
 * an open-tab video billed on its own, or a one-time video whose invoice was
 * voided. Goes through the same create_invoice SQL as every other invoice,
 * which refuses a video that is already unlocked or on an open invoice, so a
 * double click can't bill twice. Never runs on page load.
 */
export async function invoiceDeliverable(deliverableId: string, _: ActionResult): Promise<ActionResult> {
  return attempt(async () => {
    const { supabase, editor, d } = await owned(deliverableId);
    if (d.status !== "approved") throw new Error("Invoices open once your client approves a cut.");
    if (d.unlocked_at) throw new Error("This video is already unlocked.");
    if (d.price_paise <= 0) throw new Error("Set a price for this video first.");
    const { data: g } = await supabase.from("engagements").select("id,client_id,billing_type").eq("id", d.engagement_id).single();
    if (!g) throw new Error("Project not found.");
    if (g.billing_type === "retainer") throw new Error("Retainer videos are paid through the monthly retainer.");
    const id = await rpc<string>("create_invoice", {
      p_editor: editor.id,
      p_client: g.client_id,
      p_engagement: g.id,
      p_kind: g.billing_type === "one_time" ? "one_time" : "batch",
      p_items: [{ deliverable_id: d.id, description: d.title, amount_paise: d.price_paise }],
      p_notes: null,
      p_due_days: 7,
      p_tax_paise: 0,
    });
    await sendInvoiceEmail(id).catch(() => {});
    revalidatePath("/dashboard", "layout");
    return "Invoice created and sent to your client.";
  });
}

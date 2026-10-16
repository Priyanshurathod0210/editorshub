"use server";

import { revalidatePath } from "next/cache";
import { attempt, str } from "@/server/actions";
import { createAdminClient, rpc } from "@backend/db/admin";
import { portalDeliverable, portalInvoice, requirePortal } from "@backend/delivery/portal";
import { formatINR } from "@backend/domain/money";
import { notifyEditor } from "@backend/notifications/notify";
import { sendInvoiceEmail } from "@backend/billing/billing";
import type { ActionResult } from "@/components/action-form";
import type { Engagement } from "@backend/db/types";
import { CONSENT_VERSION } from "@backend/domain/consent";
import { rateLimit } from "@backend/security/rate-limit";



/**
 * Client-side actions. Every one re-validates the portal token and that the
 * target row belongs to this client before touching anything.
 */

async function engagementOk(clientId: string, engagementId: string) {
  const { data } = await createAdminClient().from("engagements").select("*").eq("id", engagementId).eq("client_id", clientId).single<Engagement>();
  if (!data) throw new Error("Not found.");
  if (data.billing_type === "open_tab" && !data.consent_accepted_at) throw new Error("Please accept the project terms first.");
  return data;
}

export async function addClientComment(token: string, deliverableId: string, versionId: string, _: ActionResult, fd: FormData): Promise<ActionResult> {
  return attempt(async () => {
    const s = await requirePortal(token);
    const d = await portalDeliverable(s, deliverableId);
    if (!d) throw new Error("Not found.");
    await engagementOk(s.client.id, d.engagement_id);
    // Notes only land on the version the client is reviewing right now, so a
    // page left open on an older cut can't file feedback under the wrong version.
    if (d.status !== "in_review" || d.current_version_id !== versionId) throw new Error("This version isn't open for notes any more. Reload the page.");
    const body = str(fd, "body", 4000);
    if (!body) throw new Error("Write a note first.");
    const raw = fd.get("timestamp_seconds");
    const ts = raw === null ? null : Number(raw);
    const admin = createAdminClient();
    const { data: v } = await admin.from("deliverable_versions").select("id").eq("id", versionId).eq("deliverable_id", d.id).maybeSingle();
    if (!v) throw new Error("Version not found.");
    const { error } = await admin.from("comments").insert({
      editor_id: s.editor.id,
      deliverable_id: d.id,
      version_id: v.id,
      author_type: "client",
      author_name: s.client.name,
      timestamp_seconds: ts !== null && Number.isFinite(ts) ? Math.max(0, ts) : null,
      body,
    });
    if (error) throw new Error(error.message);
    // One email per video per 15 minutes, so a client leaving ten notes sends one heads-up.
    if (rateLimit(`notes-mail:${d.id}`, 1, 15 * 60_000)) {
      await notifyEditor(s.editor.id, `New notes on ${d.title}`, [`${s.client.name} is leaving notes: "${body.slice(0, 200)}"`], `/dashboard/deliverables/${d.id}?v=${v.id}`).catch(() => {});
    }
    revalidatePath(`/c/${token}/d/${d.id}`);
    return "Note added.";
  });
}

/**
 * "Request changes" carries its own note box: a client who writes their
 * changes there (instead of "Add note" on the player) used to send only the
 * status, and the words never reached the editor. The note is saved first,
 * on the version being reviewed, and asking for changes with no note at all
 * is refused, so the editor always has something to work from.
 */
export async function requestChanges(token: string, deliverableId: string, versionId: string, _: ActionResult, fd: FormData): Promise<ActionResult> {
  return attempt(async () => {
    const s = await requirePortal(token);
    const d = await portalDeliverable(s, deliverableId);
    if (!d) throw new Error("Not found.");
    await engagementOk(s.client.id, d.engagement_id);
    if (d.status !== "in_review" || d.current_version_id !== versionId) throw new Error("This version isn't open for review any more. Reload the page.");
    const admin = createAdminClient();
    const { data: v } = await admin.from("deliverable_versions").select("id").eq("id", versionId).eq("deliverable_id", d.id).maybeSingle();
    if (!v) throw new Error("Version not found.");
    const body = str(fd, "body", 4000);
    const { count } = await admin.from("comments").select("id", { count: "exact", head: true }).eq("deliverable_id", d.id).eq("version_id", v.id).eq("author_type", "client").eq("resolved", false);
    if (!body && !count) throw new Error("Tell your editor what to change: write it here, or add notes on the frames above.");
    if (body) {
      const { error } = await admin.from("comments").insert({ editor_id: s.editor.id, deliverable_id: d.id, version_id: v.id, author_type: "client", author_name: s.client.name, timestamp_seconds: null, body });
      if (error) throw new Error(error.message);
    }
    await rpc("request_changes", { p_deliverable: d.id, p_actor: `client:${s.client.id}` });
    const notes = (count ?? 0) + (body ? 1 : 0);
    await notifyEditor(
      s.editor.id,
      `Changes requested: ${d.title}`,
      [`${s.client.name} asked for another version, with ${notes === 1 ? "1 note" : `${notes} notes`}.`, ...(body ? [`"${body.slice(0, 300)}"`] : [])],
      `/dashboard/deliverables/${d.id}?v=${v.id}`,
    ).catch(() => {});
    revalidatePath(`/c/${token}`, "layout");
    return "Sent. Your editor has been told.";
  });
}

export async function approveDeliverable(token: string, deliverableId: string, versionId: string, _: ActionResult): Promise<ActionResult> {
  return attempt(async () => {
    const s = await requirePortal(token);
    const d = await portalDeliverable(s, deliverableId);
    if (!d) throw new Error("Not found.");
    await engagementOk(s.client.id, d.engagement_id);
    const r = await rpc<{ unlocked: boolean; invoice_id: string | null; awaiting_cycle: boolean }>("approve_deliverable", {
      p_deliverable: d.id,
      p_version: versionId,
      p_actor: `client:${s.client.id}`,
    });
    if (r.invoice_id) await sendInvoiceEmail(r.invoice_id);
    await notifyEditor(s.editor.id, `Approved: ${d.title}`, [`${s.client.name} approved the cut.${r.unlocked ? " It's unlocked for them." : r.invoice_id ? " An invoice was issued." : ""}`], `/dashboard/deliverables/${d.id}`).catch(() => {});
    revalidatePath(`/c/${token}`, "layout");
    if (r.unlocked) return "Approved. Your full-quality file is ready to download.";
    if (r.invoice_id) return "Approved. Your invoice is ready; the full file unlocks as soon as it's paid.";
    if (r.awaiting_cycle) return "Approved. It unlocks when this month's retainer is paid.";
    return "Approved. It unlocks when your editor's invoice for it is paid.";
  });
}

export async function acceptConsent(token: string, engagementId: string, _: ActionResult, fd: FormData): Promise<ActionResult> {
  return attempt(async () => {
    const s = await requirePortal(token);
    if (fd.get("agree") !== "on") throw new Error("Tick the box to continue.");
    const admin = createAdminClient();
    const { data } = await admin
      .from("engagements")
      .update({ consent_accepted_at: new Date().toISOString(), consent_version: CONSENT_VERSION })
      .eq("id", engagementId)
      .eq("client_id", s.client.id)
      .eq("billing_type", "open_tab")
      .is("consent_accepted_at", null)
      .select("id")
      .maybeSingle();
    if (!data) throw new Error("Already accepted, or not found.");
    await admin.from("audit_log").insert({ editor_id: s.editor.id, actor: `client:${s.client.id}`, action: "open_tab.consent", target: engagementId, meta: { version: CONSENT_VERSION } });
    revalidatePath(`/c/${token}`, "layout");
    return "Thanks. You're all set.";
  });
}

/**
 * The client says they've paid an invoice directly (UPI or bank transfer),
 * optionally with the UPI reference or UTR. Only a note for the editor: the
 * invoice stays open until the editor marks it paid, which is what unlocks.
 */
export async function reportPayment(token: string, invoiceId: string, _: ActionResult, fd: FormData): Promise<ActionResult> {
  return attempt(async () => {
    const s = await requirePortal(token);
    const inv = await portalInvoice(s, invoiceId);
    if (!inv) throw new Error("Not found.");
    if (inv.status === "paid") return "This invoice is already marked paid. Your files are ready.";
    if (inv.status !== "issued") throw new Error("This invoice can't be paid any more. Check with your editor.");
    if (!rateLimit(`report-paid:${inv.id}`, 5, 60 * 60_000)) throw new Error("You've already told your editor. They'll confirm soon.");
    // Keep references readable: letters, digits and a few separators.
    const ref = str(fd, "ref", 100).replace(/[^\w\- /.#]/g, "").trim() || null;
    const admin = createAdminClient();
    const { data, error } = await admin
      .from("invoices")
      .update({ client_reported_paid_at: new Date().toISOString(), client_payment_ref: ref })
      .eq("id", inv.id)
      .eq("client_id", s.client.id)
      .eq("editor_id", s.editor.id)
      .eq("status", "issued")
      .select("id, number")
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!data) throw new Error("This invoice changed while you were here. Reload the page.");
    await admin.from("audit_log").insert({ editor_id: s.editor.id, actor: `client:${s.client.id}`, action: "invoice.client_reported_paid", target: inv.id, meta: { ref } });
    // One email per invoice per 10 minutes, so a corrected reference doesn't spam.
    if (rateLimit(`report-paid-mail:${inv.id}`, 1, 10 * 60_000)) {
      await notifyEditor(
        s.editor.id,
        `${s.client.name} says they paid ${data.number}`,
        [
          `${s.client.name} says they've paid invoice ${data.number} (${formatINR(inv.total_paise)}) directly.${ref ? ` Reference: ${ref}.` : ""}`,
          "Check that the money has reached your UPI or bank account, then open the invoice and press Mark as paid. Their files unlock as soon as you do.",
        ],
        `/dashboard/invoices/${inv.id}`,
      ).catch(() => {});
    }
    revalidatePath(`/c/${token}/invoices/${inv.id}`);
    return `Thanks. ${s.editor.display_name} has been told and will unlock your files once the payment shows up.`;
  });
}

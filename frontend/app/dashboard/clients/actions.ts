"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireEditor, requireFeature } from "@/server/auth";
import { attempt, check, optStr, str } from "@/server/actions";
import { rupeesToPaise } from "@backend/domain/money";
import { createPortalLink, currentPortalUrl, revokePortalLinks } from "@backend/delivery/portal";
import { notifyPortalLink } from "@backend/notifications/notify";
import type { ActionResult } from "@/components/action-form";

export async function createClientWithEngagement(_: ActionResult, fd: FormData): Promise<ActionResult> {
  let dest: string | null = null;
  const res = await attempt(async () => {
    const { supabase, editor } = await requireEditor();
    await requireFeature(editor.id, "client_delivery");
    const name = str(fd, "name", 120);
    if (!name) throw new Error("Client name is required.");
    const email = optStr(fd, "email", 200)?.toLowerCase() ?? null;
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("That email doesn't look right.");
    const { data: client, error } = await supabase
      .from("clients")
      .insert({ editor_id: editor.id, name, email, company: optStr(fd, "company", 120), phone: optStr(fd, "phone", 40), notes: optStr(fd, "notes", 2000) })
      .select("id")
      .single();
    check(error);
    const g = await insertEngagement(fd, editor.id, client!.id);
    dest = `/dashboard/engagements/${g}`;
  });
  if (dest) redirect(dest);
  return res;
}

async function insertEngagement(fd: FormData, editorId: string, clientId: string) {
  const { supabase } = await requireEditor();
  const billing = str(fd, "billing_type");
  if (!["one_time", "retainer", "open_tab"].includes(billing)) throw new Error("Pick a billing type.");
  const row: Record<string, unknown> = {
    editor_id: editorId,
    client_id: clientId,
    title: str(fd, "title", 120) || "Untitled project",
    billing_type: billing,
  };
  if (billing === "retainer") {
    const amount = rupeesToPaise(fd.get("retainer_amount"));
    if (!amount || amount < 100) throw new Error("Enter the monthly retainer amount.");
    const slots = Number(str(fd, "slots_per_cycle"));
    row.retainer_amount_paise = amount;
    row.slots_per_cycle = slots > 0 ? Math.min(slots, 999) : null;
    row.overage_price_paise = rupeesToPaise(fd.get("overage_price"));
    const ov = str(fd, "overage_policy");
    const ro = str(fd, "rollover_policy");
    const ca = str(fd, "cancel_policy");
    if (ov) row.overage_policy = ov;
    if (ro) row.rollover_policy = ro;
    if (ca) row.cancel_policy = ca;
  }
  const { data, error } = await supabase.from("engagements").insert(row).select("id").single();
  check(error);
  return data!.id as string;
}

export async function addEngagement(clientId: string, _: ActionResult, fd: FormData): Promise<ActionResult> {
  let dest: string | null = null;
  const res = await attempt(async () => {
    const { editor } = await requireEditor();
    await requireFeature(editor.id, "client_delivery");
    dest = `/dashboard/engagements/${await insertEngagement(fd, editor.id, clientId)}`;
  });
  if (dest) redirect(dest);
  return res;
}

export async function updateClient(clientId: string, _: ActionResult, fd: FormData): Promise<ActionResult> {
  return attempt(async () => {
    const { supabase } = await requireEditor();
    const { error } = await supabase
      .from("clients")
      .update({
        name: str(fd, "name", 120),
        email: optStr(fd, "email", 200)?.toLowerCase() ?? null,
        company: optStr(fd, "company", 120),
        phone: optStr(fd, "phone", 40),
        notes: optStr(fd, "notes", 2000),
      })
      .eq("id", clientId);
    check(error);
    revalidatePath(`/dashboard/clients/${clientId}`);
  });
}

async function ownedClient(clientId: string) {
  const { supabase, editor } = await requireEditor();
  const { data: client } = await supabase.from("clients").select("*").eq("id", clientId).maybeSingle();
  if (!client) throw new Error("Client not found.");
  return { editor, client };
}

export async function issuePortalLink(clientId: string, _: ActionResult, fd: FormData): Promise<ActionResult> {
  return attempt(async () => {
    const { editor, client } = await ownedClient(clientId);
    const days = Number(str(fd, "expires"));
    const { url } = await createPortalLink(editor.id, client.id, days > 0 ? days : null);
    if (fd.get("send") === "on" && client.email) {
      const r = await notifyPortalLink({ to: client.email, clientName: client.name, editorName: editor.display_name, url, replyTo: editor.contact_email ?? undefined });
      revalidatePath(`/dashboard/clients/${clientId}`);
      return r?.sent ? `New link created and emailed to ${client.email}.` : `New link created. Email not sent (${r?.reason ?? "no email"}).`;
    }
    revalidatePath(`/dashboard/clients/${clientId}`);
    return "New link created. Older links stopped working.";
  });
}

export async function emailPortalLink(clientId: string, _: ActionResult): Promise<ActionResult> {
  return attempt(async () => {
    const { editor, client } = await ownedClient(clientId);
    if (!client.email) throw new Error("Add the client's email first.");
    const cur = await currentPortalUrl(client.id);
    if (!cur) throw new Error("Create a link first.");
    const r = await notifyPortalLink({ to: client.email, clientName: client.name, editorName: editor.display_name, url: cur.url, replyTo: editor.contact_email ?? undefined });
    return r?.sent ? `Emailed to ${client.email}.` : `Not sent (${r?.reason}). In development, email only goes to allow-listed addresses.`;
  });
}

export async function revokeLinks(clientId: string, _: ActionResult): Promise<ActionResult> {
  return attempt(async () => {
    await ownedClient(clientId);
    await revokePortalLinks(clientId);
    revalidatePath(`/dashboard/clients/${clientId}`);
    return "All links for this client are now dead.";
  });
}

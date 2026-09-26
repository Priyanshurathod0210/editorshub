import "server-only";
import { cache } from "react";
import { createAdminClient } from "../db/admin";
import { decryptSecret, encryptSecret, hashToken, newToken } from "../security/crypto";
import { env } from "../config/env";
import type { Client, Editor } from "../db/types";

/**
 * Client portal access. A client never has a Supabase session: they hold an
 * unguessable token in their link. We store only its SHA-256, check expiry
 * and revocation on every request, then act with the service role strictly
 * scoped to that client's rows.
 */
export async function createPortalLink(editorId: string, clientId: string, expiresInDays: number | null) {
  const admin = createAdminClient();
  const token = newToken();
  // One live link per client: issuing a new one revokes the old ones.
  await admin.from("client_access_links").update({ revoked_at: new Date().toISOString() }).eq("client_id", clientId).is("revoked_at", null);
  const { error } = await admin.from("client_access_links").insert({
    editor_id: editorId,
    client_id: clientId,
    token_hash: hashToken(token),
    token_enc: encryptSecret(token),
    expires_at: expiresInDays ? new Date(Date.now() + expiresInDays * 86400000).toISOString() : null,
  });
  if (error) throw new Error(error.message);
  return { token, url: `${env.appUrl()}/c/${token}` };
}

/** The client's current live portal URL, if any (for the dashboard and emails). */
export async function currentPortalUrl(clientId: string): Promise<{ url: string; expires_at: string | null } | null> {
  const { data } = await createAdminClient()
    .from("client_access_links")
    .select("token_enc, expires_at")
    .eq("client_id", clientId)
    .is("revoked_at", null)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!data?.token_enc) return null;
  if (data.expires_at && new Date(data.expires_at).getTime() < Date.now()) return null;
  return { url: `${env.appUrl()}/c/${decryptSecret(data.token_enc)}`, expires_at: data.expires_at };
}

export async function revokePortalLinks(clientId: string) {
  await createAdminClient().from("client_access_links").update({ revoked_at: new Date().toISOString() }).eq("client_id", clientId).is("revoked_at", null);
}

export type PortalSession ={ client: Client; editor: Editor; linkId: string; token: string };

export type PortalFailure = "invalid" | "expired" | "revoked" | "suspended";

export const resolvePortal = cache(async (token: string): Promise<PortalSession | { error: PortalFailure }> => {
  if (!/^[A-Za-z0-9_-]{20,100}$/.test(token)) return { error: "invalid" };
  const admin = createAdminClient();
  const { data: link } = await admin.from("client_access_links").select("*").eq("token_hash", hashToken(token)).maybeSingle();
  if (!link) return { error: "invalid" };
  if (link.revoked_at) return { error: "revoked" };
  if (link.expires_at && new Date(link.expires_at).getTime() < Date.now()) return { error: "expired" };
  const [{ data: client }, { data: editor }] = await Promise.all([
    admin.from("clients").select("*").eq("id", link.client_id).single<Client>(),
    admin.from("editors").select("*").eq("id", link.editor_id).single<Editor>(),
  ]);
  if (!client || !editor) return { error: "invalid" };
  if (editor.suspended) return { error: "suspended" };
  // Best-effort touch; never block the request on it.
  void admin.from("client_access_links").update({ last_used_at: new Date().toISOString() }).eq("id", link.id);
  return { client, editor, linkId: link.id, token };
});

export async function requirePortal(token: string): Promise<PortalSession> {
  const r = await resolvePortal(token);
  if ("error" in r) throw new PortalError(r.error);
  return r;
}

export class PortalError extends Error {
  constructor(public reason: PortalFailure) {
    super(`portal:${reason}`);
  }
}

/** Load a deliverable only if it belongs to this portal's client. */
export async function portalDeliverable(s: PortalSession, deliverableId: string) {
  const { data } = await createAdminClient()
    .from("deliverables")
    .select("*")
    .eq("id", deliverableId)
    .eq("client_id", s.client.id)
    .eq("editor_id", s.editor.id)
    .maybeSingle();
  return data;
}

export async function portalInvoice(s: PortalSession, invoiceId: string) {
  const { data } = await createAdminClient()
    .from("invoices")
    .select("*")
    .eq("id", invoiceId)
    .eq("client_id", s.client.id)
    .eq("editor_id", s.editor.id)
    .maybeSingle();
  return data;
}

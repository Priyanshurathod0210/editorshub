"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requirePlatformAdmin } from "@/server/auth";
import { attempt, str } from "@/server/actions";
import { createAdminClient, rpc } from "@backend/db/admin";
import { codeHint, hashEarlyAccessCode, newEarlyAccessCode } from "@backend/domain/early-access";
import type { ActionResult } from "@/components/action-form";

/**
 * Early access admin (migration 0009). Every action re-checks the platform
 * admin (requirePlatformAdmin redirects anyone else) and writes audit_log.
 * Approving sends no email: emailing people other than the owner needs his
 * go-ahead, so approved emails simply can sign up from then on.
 */

async function audit(actor: string, action: string, target: string, meta: Record<string, unknown> = {}) {
  await createAdminClient().from("audit_log").insert({ editor_id: null, actor, action, target, meta });
}

const uuid = z.string().uuid();
const review = z.enum(["approved", "declined", "requested"]);

export async function reviewRequest(id: string, status: string) {
  const { user } = await requirePlatformAdmin();
  const p = z.object({ id: uuid, status: review }).safeParse({ id, status });
  if (!p.success) return;
  const r = await rpc<{ email: string }>("review_early_access", { p_id: p.data.id, p_status: p.data.status, p_admin: user.id });
  const verb = p.data.status === "requested" ? "reopen" : p.data.status === "approved" ? "approve" : "decline";
  await audit(`admin:${user.id}`, `admin.early_access.${verb}`, r.email, { request: p.data.id });
  revalidatePath("/admin/early-access");
  revalidatePath("/admin");
}

/** Let someone in directly, by email. */
export async function approveEmail(_: ActionResult, fd: FormData): Promise<ActionResult> {
  return attempt(async () => {
    const { user } = await requirePlatformAdmin();
    const email = z.string().trim().toLowerCase().email().max(254).safeParse(fd.get("email"));
    if (!email.success) throw new Error("Enter a valid email.");
    await rpc("approve_early_access_email", { p_email: email.data, p_source: "admin", p_admin: user.id });
    await audit(`admin:${user.id}`, "admin.early_access.approve", email.data, { direct: true });
    revalidatePath("/admin/early-access");
    return `${email.data} can sign up now.`;
  });
}

export type CodeResult = { error?: string; code?: string; label?: string } | null;

/** Create a code. The plain code is returned once and never stored. */
export async function createCode(_: CodeResult, fd: FormData): Promise<CodeResult> {
  const { user } = await requirePlatformAdmin();
  const p = z
    .object({
      label: z.string().max(80, "Keep the label under 80 characters."),
      max_uses: z.coerce.number().int("Uses must be a whole number.").min(1, "At least 1 use.").max(10000, "At most 10,000 uses."),
      days: z.union([z.literal(""), z.coerce.number().int("Days must be a whole number.").min(1, "At least 1 day.").max(365, "At most 365 days.")]),
    })
    .safeParse({ label: str(fd, "label", 200), max_uses: str(fd, "max_uses") || "1", days: str(fd, "days") });
  if (!p.success) return { error: p.error.issues[0].message };
  const code = newEarlyAccessCode();
  const expires = p.data.days === "" ? null : new Date(Date.now() + p.data.days * 86_400_000).toISOString();
  const { data, error } = await createAdminClient()
    .from("early_access_codes")
    .insert({ code_hash: hashEarlyAccessCode(code), hint: codeHint(code), label: p.data.label || null, max_uses: p.data.max_uses, expires_at: expires, created_by: user.id })
    .select("id")
    .single();
  if (error || !data) return { error: "Couldn't create the code. Try again." };
  await audit(`admin:${user.id}`, "admin.early_access.code_create", data.id, { label: p.data.label || null, max_uses: p.data.max_uses, expires_at: expires });
  revalidatePath("/admin/early-access");
  return { code, label: p.data.label };
}

export async function disableCode(id: string) {
  const { user } = await requirePlatformAdmin();
  if (!uuid.safeParse(id).success) return;
  await createAdminClient().from("early_access_codes").update({ disabled_at: new Date().toISOString() }).eq("id", id).is("disabled_at", null);
  await audit(`admin:${user.id}`, "admin.early_access.code_disable", id);
  revalidatePath("/admin/early-access");
}

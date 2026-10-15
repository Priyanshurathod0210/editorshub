"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { auditAdmin, requireOwner } from "@/server/admin";
import { attempt } from "@/server/actions";
import { rpc } from "@backend/db/admin";
import type { ActionResult } from "@/components/action-form";

/**
 * The admin team (D-37). Owner only, and only with the console unlocked
 * (requireOwner); the database re-checks the owner in every function.
 * Nobody is emailed: the owner tells new members themselves.
 */

const uuid = z.string().uuid();

export async function addMember(_: ActionResult, fd: FormData): Promise<ActionResult> {
  return attempt(async () => {
    const { user } = await requireOwner();
    const email = z.string().trim().toLowerCase().email().max(254).safeParse(fd.get("email"));
    if (!email.success) throw new Error("Enter the email of their Dailie account.");
    const uid = await rpc<string>("add_platform_member", { p_owner: user.id, p_email: email.data });
    await auditAdmin(user.id, "admin.team_add", uid, { email: email.data });
    revalidatePath("/admin/team");
    return `${email.data} is on the team. No email was sent: let them know to open the admin console, where they'll set up their authenticator.`;
  });
}

export async function removeMember(uid: string, _: ActionResult, __?: FormData): Promise<ActionResult> {
  return attempt(async () => {
    const { user } = await requireOwner();
    if (!uuid.safeParse(uid).success) throw new Error("Unknown member.");
    const email = await rpc<string>("remove_platform_member", { p_owner: user.id, p_uid: uid });
    await auditAdmin(user.id, "admin.team_remove", uid, { email });
    revalidatePath("/admin/team");
    return `${email} can no longer open the console.`;
  });
}

export async function resetMember(uid: string, _: ActionResult, __?: FormData): Promise<ActionResult> {
  return attempt(async () => {
    const { user } = await requireOwner();
    if (!uuid.safeParse(uid).success) throw new Error("Unknown member.");
    const email = await rpc<string>("reset_platform_member_totp", { p_owner: user.id, p_uid: uid });
    await auditAdmin(user.id, "admin.team_reset_authenticator", uid, { email });
    revalidatePath("/admin/team");
    return `${email} will connect a new authenticator on their next visit.`;
  });
}

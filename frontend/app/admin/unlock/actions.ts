"use server";

import { redirect } from "next/navigation";
import { adminState, auditAdmin, clearUnlockCookie, requireAdmin, safeAdminPath, setUnlockCookie } from "@/server/admin";
import { str } from "@/server/actions";
import { createAdminClient, rpc } from "@backend/db/admin";
import { decryptSecret } from "@backend/security/crypto";
import { hashRecoveryCode, looksLikeRecoveryCode, verifyTotp } from "@backend/security/totp";
import type { ActionResult } from "@/components/action-form";

/**
 * Opening the console (D-37). A code attempt is counted in the database
 * before it is checked (platform_unlock_attempt), so parallel guesses can't
 * get past five; the fifth wrong one locks the member for 15 minutes. A
 * matched code's 30-second step is recorded and can't be used again.
 */

const MAX_TRIES = 5;

function lockedFor(until: string | null) {
  const mins = until ? Math.max(1, Math.ceil((new Date(until).getTime() - Date.now()) / 60_000)) : 15;
  return `Too many wrong codes. The console is locked for ${mins} more minute${mins === 1 ? "" : "s"}.`;
}

/** Shared by both forms: who is asking, and is a try allowed right now. */
async function begin() {
  const { user, state } = await adminState();
  if (state.kind === "open") return { user, open: true as const };
  if (state.kind === "enroll" || state.kind === "missing") redirect("/admin/enroll");
  if (state.kind !== "locked") redirect("/dashboard");
  const n = await rpc<number>("platform_unlock_attempt", { p_uid: user.id });
  if (n === -2) redirect("/admin/enroll");
  return { user, open: false as const, n };
}

async function refused(uid: string, n: number, how: "code" | "recovery"): Promise<ActionResult> {
  await auditAdmin(uid, "admin.unlock_failed", uid, { attempt: n, with: how });
  if (n >= MAX_TRIES) {
    await auditAdmin(uid, "admin.lockout", uid, { minutes: 15 });
    return { error: "That didn't match, and it was the fifth try. The console is locked for 15 minutes." };
  }
  const left = MAX_TRIES - n;
  return { error: `${how === "code" ? "That code didn't match" : "That recovery code isn't one of yours, or it was used already"}. ${left} ${left === 1 ? "try" : "tries"} left before a 15-minute lock.` };
}

export async function unlock(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const next = safeAdminPath(fd.get("next"));
  const code = str(fd, "code", 20).replace(/\s/g, "");
  if (!/^\d{6}$/.test(code)) return { error: "Type the 6-digit code your authenticator app shows for Dailie Admin." };
  const b = await begin();
  if (b.open) redirect(next);
  if (b.n === -1) {
    const { data } = await createAdminClient().from("platform_team").select("locked_until").eq("user_id", b.user.id).single();
    return { error: lockedFor(data?.locked_until ?? null) };
  }
  const { data: row } = await createAdminClient().from("platform_team").select("totp_secret_enc,last_used_step").eq("user_id", b.user.id).single();
  if (!row?.totp_secret_enc) redirect("/admin/enroll");
  const step = verifyTotp(decryptSecret(row.totp_secret_enc), code, Date.now(), row.last_used_step === null ? null : Number(row.last_used_step));
  const iat = step === null ? null : await rpc<number | null>("platform_unlock_success", { p_uid: b.user.id, p_step: step });
  if (iat === null || iat === undefined) return refused(b.user.id, b.n, "code");
  await setUnlockCookie(b.user.id, Number(iat));
  await auditAdmin(b.user.id, "admin.unlock", b.user.id, { with: "code" });
  redirect(next);
}

export async function unlockWithRecovery(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const next = safeAdminPath(fd.get("next"));
  const code = str(fd, "recovery", 40);
  if (!looksLikeRecoveryCode(code)) return { error: "A recovery code is 10 letters and numbers, like abcde-23456." };
  const b = await begin();
  if (b.open) redirect(next);
  if (b.n === -1) {
    const { data } = await createAdminClient().from("platform_team").select("locked_until").eq("user_id", b.user.id).single();
    return { error: lockedFor(data?.locked_until ?? null) };
  }
  const iat = await rpc<number | null>("platform_use_recovery_code", { p_uid: b.user.id, p_hash: hashRecoveryCode(code) });
  if (iat === null || iat === undefined) return refused(b.user.id, b.n, "recovery");
  await setUnlockCookie(b.user.id, Number(iat));
  const { data } = await createAdminClient().from("platform_team").select("recovery_hashes").eq("user_id", b.user.id).single();
  await auditAdmin(b.user.id, "admin.unlock", b.user.id, { with: "recovery code", recovery_codes_left: data?.recovery_hashes?.length ?? null });
  redirect(next);
}

/** The Lock button: this browser's cookie goes, and every earlier unlock of this member stops working. */
export async function lockConsole() {
  const { user } = await requireAdmin();
  await rpc("platform_lock_sessions", { p_uid: user.id });
  await clearUnlockCookie();
  await auditAdmin(user.id, "admin.lock", user.id);
  redirect("/admin/unlock?locked=1");
}

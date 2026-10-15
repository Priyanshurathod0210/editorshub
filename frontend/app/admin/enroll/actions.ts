"use server";

import { redirect } from "next/navigation";
import { adminState, auditAdmin, openSetup, setUnlockCookie } from "@/server/admin";
import { str } from "@/server/actions";
import { rpc } from "@backend/db/admin";
import { env } from "@backend/config/env";
import { encryptSecret } from "@backend/security/crypto";
import { rateLimit } from "@backend/security/rate-limit";
import { hashRecoveryCode, newRecoveryCodes, verifyTotp } from "@backend/security/totp";

/**
 * Setting up an authenticator (D-37). The setup page hands the browser the
 * new secret twice: as a QR code and text for the person, and sealed
 * (AES-GCM, bound to their user id, valid 30 minutes) in a hidden field for
 * this action. Nothing is saved until a code from the app matches; then
 * the secret is stored encrypted, eight recovery codes are made (shown once,
 * stored as hashes) and the console is unlocked.
 */

export type EnrollResult = { error?: string; codes?: string[]; role?: "owner" | "admin" } | null;

export async function enroll(_: EnrollResult, fd: FormData): Promise<EnrollResult> {
  const { user, state } = await adminState("/admin/enroll");
  if (state.kind === "open" || state.kind === "locked") redirect("/admin");
  if (state.kind === "missing") return { error: "The admin team table isn't in the database yet. Run migration 0010, then reload." };
  if (state.kind !== "enroll") redirect("/dashboard");
  if (!rateLimit(`admin-enroll:${user.id}`, 10, 15 * 60_000)) return { error: "Too many tries. Wait 15 minutes, then reload this page and scan the new code." };

  const secret = openSetup(str(fd, "ticket", 4000), user.id);
  if (!secret) return { error: "This setup page has expired. Reload it, then scan the new QR code." };
  const code = str(fd, "code", 20).replace(/\s/g, "");
  if (!/^\d{6}$/.test(code)) return { error: "Type the 6-digit code your authenticator app shows for Dailie Admin." };
  const step = verifyTotp(secret, code, Date.now());
  if (step === null) {
    await auditAdmin(user.id, "admin.enroll_failed", user.id, {});
    return { error: "That code didn't match. Check the app shows Dailie Admin with your email, and that your phone's clock is set automatically." };
  }

  const codes = newRecoveryCodes();
  let r: { role: "owner" | "admin"; iat: number };
  try {
    r = await rpc<{ role: "owner" | "admin"; iat: number }>("enroll_platform_member", {
      p_uid: user.id,
      p_secret_enc: encryptSecret(secret),
      p_recovery_hashes: codes.map(hashRecoveryCode),
      p_step: step,
      p_owner_email: env.adminOwnerEmail() || null,
    });
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Couldn't save the authenticator. Try again." };
  }
  await setUnlockCookie(user.id, Number(r.iat));
  await auditAdmin(user.id, "admin.enroll", user.id, { role: r.role, first_owner: !state.member });
  return { codes, role: r.role };
}

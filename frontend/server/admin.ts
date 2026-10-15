import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { getUser } from "@/server/auth";
import { createAdminClient } from "@backend/db/admin";
import { env } from "@backend/config/env";
import { decryptSecret, encryptSecret } from "@backend/security/crypto";
import { ADMIN_UNLOCK_COOKIE, adminUnlockCookieOptions, adminUnlockKey, readAdminUnlock, signAdminUnlock } from "@backend/security/admin-unlock";

/**
 * The admin console's gate (migration 0010, DECISIONS D-37). Three things
 * must hold on every admin page and every admin action:
 *   1. a signed-in Dailie account,
 *   2. that is on platform_team with an authenticator set up,
 *   3. and a valid unlock cookie: a code typed in this browser session, used
 *      in the last 15 minutes, at most 8 hours ago, and not since locked or
 *      reset (sessions_after).
 * profiles.is_platform_admin no longer opens anything here; it only lets
 * the first owner set up when no owner exists yet.
 */

export type TeamMember = {
  user_id: string;
  email: string;
  role: "owner" | "admin";
  enrolled_at: string | null;
  last_used_step: number | null;
  failed_attempts: number;
  locked_until: string | null;
  sessions_after: string;
  last_unlock_at: string | null;
};

const MEMBER_COLS = "user_id,email,role,enrolled_at,last_used_step,failed_attempts,locked_until,sessions_after,last_unlock_at";

export type AdminState =
  /** Migration 0010 isn't applied: nobody can open the console. */
  | { kind: "missing" }
  /** Not on the team and not able to become its first owner. */
  | { kind: "none" }
  /** Needs to set up an authenticator: a member without one, or the first owner. */
  | { kind: "enroll"; member: TeamMember | null }
  /** Set up, but this browser hasn't typed a code (or it lapsed). */
  | { kind: "locked"; member: TeamMember }
  | { kind: "open"; member: TeamMember };

export function unlockKey() {
  return adminUnlockKey(env.encryptionKey());
}

export async function loadMember(uid: string): Promise<{ member: TeamMember | null; missing: boolean }> {
  const { data, error } = await createAdminClient().from("platform_team").select(MEMBER_COLS).eq("user_id", uid).maybeSingle<TeamMember>();
  if (error) {
    console.error("[admin] platform_team read failed:", error.message);
    return { member: null, missing: true };
  }
  return { member: data, missing: false };
}

/** With no owner yet: the ADMIN_OWNER_EMAIL account, or an account already flagged as platform admin. */
export async function canBootstrap(user: User) {
  const admin = createAdminClient();
  const { count, error } = await admin.from("platform_team").select("user_id", { count: "exact", head: true }).eq("role", "owner");
  if (error || (count ?? 0) > 0) return false;
  const want = env.adminOwnerEmail();
  if (want && (user.email ?? "").trim().toLowerCase() === want) return true;
  const { data } = await admin.from("profiles").select("is_platform_admin").eq("id", user.id).maybeSingle();
  return !!data?.is_platform_admin;
}

function sessionsAfterMs(m: TeamMember) {
  return Math.floor(new Date(m.sessions_after).getTime());
}

/** Where the signed-in user stands with the console. Redirects to sign-in when signed out. */
export async function adminState(next = "/admin"): Promise<{ user: User; state: AdminState }> {
  const { user } = await getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);
  const { member, missing } = await loadMember(user.id);
  if (missing) return { user, state: { kind: "missing" } };
  if (!member) return { user, state: (await canBootstrap(user)) ? { kind: "enroll", member: null } : { kind: "none" } };
  if (!member.enrolled_at) return { user, state: { kind: "enroll", member } };
  const jar = await cookies();
  const u = readAdminUnlock(unlockKey(), jar.get(ADMIN_UNLOCK_COOKIE)?.value, user.id, Date.now());
  if (!u || u.iat < sessionsAfterMs(member)) return { user, state: { kind: "locked", member } };
  return { user, state: { kind: "open", member } };
}

/** Only an "/admin..." path may be a return address. */
export function safeAdminPath(p: unknown) {
  const s = typeof p === "string" ? p : "";
  return /^\/admin(\/[A-Za-z0-9/_-]*)?(\?[^\s]*)?$/.test(s) && !s.startsWith("/admin/unlock") && !s.startsWith("/admin/enroll") ? s : "/admin";
}

/**
 * Every admin page and server action starts here. Anyone who isn't an
 * unlocked team member is sent away: to the dashboard, to set up their
 * authenticator, or to the code screen.
 */
export async function requireAdmin(from = "/admin") {
  const { user, state } = await adminState(from);
  if (state.kind === "open") return { user, member: state.member };
  if (state.kind === "locked") redirect(`/admin/unlock?next=${encodeURIComponent(safeAdminPath(from))}`);
  if (state.kind === "enroll" || state.kind === "missing") redirect("/admin/enroll");
  redirect("/dashboard");
}

/** The owner, unlocked. Team changes only. */
export async function requireOwner(from = "/admin/team") {
  const r = await requireAdmin(from);
  if (r.member.role !== "owner") throw new Error("Only the owner can change the team.");
  return r;
}

/** Start an unlocked console session (server actions only: it sets a cookie). */
export async function setUnlockCookie(uid: string, iat: number) {
  // iat comes from the database's clock, like sessions_after, so Lock and reset compare like with like.
  const seen = Math.max(Date.now(), iat);
  (await cookies()).set(ADMIN_UNLOCK_COOKIE, signAdminUnlock(unlockKey(), { uid, iat, seen }), adminUnlockCookieOptions);
}

export async function clearUnlockCookie() {
  (await cookies()).set(ADMIN_UNLOCK_COOKIE, "", { ...adminUnlockCookieOptions, maxAge: 0 });
}

/** One audit_log row for the console (actor admin:<uid>, no editor). */
export async function auditAdmin(actorUid: string, action: string, target: string | null, meta: Record<string, unknown> = {}) {
  const { error } = await createAdminClient().from("audit_log").insert({ editor_id: null, actor: `admin:${actorUid}`, action, target, meta });
  if (error) console.error("[admin] audit failed:", error.message);
}

// ---- setup tickets ----------------------------------------------------------
// The setup page seals the new secret for the enrol action: AES-GCM under
// APP_ENCRYPTION_KEY, bound to the user, valid 30 minutes. Not a server
// action (this module is server-only), so it can't be used as an oracle.

const TICKET_MS = 30 * 60 * 1000;

export function sealSetup(uid: string, secret: string) {
  return encryptSecret(JSON.stringify({ uid, secret, at: Date.now() }));
}

export function openSetup(ticket: string, uid: string): string | null {
  try {
    const t = JSON.parse(decryptSecret(ticket)) as { uid?: string; secret?: string; at?: number };
    if (t.uid !== uid || typeof t.secret !== "string" || typeof t.at !== "number") return null;
    if (Date.now() - t.at > TICKET_MS || t.at > Date.now() + 60_000) return null;
    return t.secret;
  } catch {
    return null;
  }
}

/** Is a member's 15-minute lock still running? */
export function lockedNow(until: string | null | undefined) {
  return !!until && new Date(until).getTime() > Date.now();
}

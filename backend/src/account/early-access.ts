import "server-only";
import { createAdminClient, rpc } from "../db/admin";
import { env } from "../config/env";
import { canonicalCode, hashEarlyAccessCode, mayEnter, type EarlyAccessSource, type EarlyAccessStatus } from "../domain/early-access";

/**
 * Early access (migration 0009). Every function here runs with the service
 * role, so callers validate input and rate-limit first. The database
 * enforces the same rule on its own: auth.users refuses an unapproved email.
 */

export async function earlyAccessStatus(email: string): Promise<EarlyAccessStatus> {
  return rpc<EarlyAccessStatus>("early_access_status", { p_email: email });
}

/**
 * May this email go on to create an account? Existing accounts (platform
 * admins included) always may. With the gate off the email is approved on
 * the spot, so the database's check lets the sign-up through.
 */
export async function allowedToSignUp(email: string) {
  if (!env.earlyAccess()) {
    await rpc("approve_early_access_email", { p_email: email, p_source: "open sign-up" satisfies EarlyAccessSource });
    return true;
  }
  return mayEnter(await earlyAccessStatus(email));
}

export async function recordEarlyAccessRequest(email: string, source: EarlyAccessSource, name?: string | null, edits?: string | null) {
  return rpc<string>("request_early_access", { p_email: email, p_name: name ?? null, p_edits: edits ?? null, p_source: source });
}

/** True when the code approved the email (or it was already approved). */
export async function redeemEarlyAccessCode(code: string, email: string) {
  if (!canonicalCode(code)) return false;
  const r = await rpc<string>("redeem_early_access_code", { p_code_hash: hashEarlyAccessCode(code), p_email: email });
  return r === "approved";
}

export async function earlyAccessCounts() {
  const admin = createAdminClient();
  const count = (status: string) => admin.from("early_access_requests").select("id", { count: "exact", head: true }).eq("status", status);
  const [r, a, d] = await Promise.all([count("requested"), count("approved"), count("declined")]);
  return { requested: r.count ?? 0, approved: a.count ?? 0, declined: d.count ?? 0 };
}

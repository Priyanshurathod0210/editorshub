import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * The admin console's unlock cookie. After a member types a current
 * authenticator code, the server sets this cookie: their user id, when the
 * console was unlocked, and when it was last used, signed with HMAC-SHA256
 * under a key derived from APP_ENCRYPTION_KEY. It is httpOnly, Secure,
 * SameSite=Strict, scoped to /admin and has no Max-Age, so it dies with the
 * browser. The server re-checks it on every admin page and action; the proxy
 * renews "last used" while the console is in use.
 *
 * Pure (node:crypto only, no "server-only"), so proxy.ts and tests can use it.
 */

export const ADMIN_UNLOCK_COOKIE = "dailie_admin_unlock";
export const ADMIN_UNLOCK_PATH = "/admin";
/** Locks again after 15 minutes without a page view or action. */
export const ADMIN_IDLE_MS = 15 * 60 * 1000;
/** And after 8 hours whatever happens. */
export const ADMIN_MAX_MS = 8 * 60 * 60 * 1000;
/** The proxy rewrites the cookie at most this often. */
export const ADMIN_RENEW_MS = 30 * 1000;

export type AdminUnlock = { uid: string; iat: number; seen: number };

/** A key just for this cookie, so the cookie's MAC never doubles as anything else. */
export function adminUnlockKey(appEncryptionKey: string) {
  if (!appEncryptionKey) throw new Error("APP_ENCRYPTION_KEY is not set");
  return createHmac("sha256", Buffer.from(appEncryptionKey, "base64")).update("dailie/admin-unlock-cookie/v1").digest();
}

function mac(key: Buffer, body: string) {
  return createHmac("sha256", key).update(body).digest("base64url");
}

export function signAdminUnlock(key: Buffer, u: AdminUnlock) {
  const body = `v1.${u.uid}.${u.iat}.${u.seen}`;
  return `${body}.${mac(key, body)}`;
}

/**
 * The cookie's contents if it is genuine, belongs to `uid`, and is neither
 * idle for 15 minutes nor older than 8 hours. Anything else is null.
 */
export function readAdminUnlock(key: Buffer, value: string | undefined | null, uid: string, now: number): AdminUnlock | null {
  if (!value || value.length > 300) return null;
  const parts = value.split(".");
  if (parts.length !== 5 || parts[0] !== "v1") return null;
  const [, id, iatS, seenS, sig] = parts;
  const want = Buffer.from(mac(key, `v1.${id}.${iatS}.${seenS}`));
  const got = Buffer.from(sig);
  if (want.length !== got.length || !timingSafeEqual(want, got)) return null;
  if (id !== uid) return null;
  const iat = Number(iatS);
  const seen = Number(seenS);
  if (!Number.isSafeInteger(iat) || !Number.isSafeInteger(seen) || seen < iat) return null;
  // A little slack for clocks between instances; nothing from the future beyond it.
  if (iat > now + 60_000 || seen > now + 60_000) return null;
  if (now - seen > ADMIN_IDLE_MS || now - iat > ADMIN_MAX_MS) return null;
  return { uid: id, iat, seen };
}

/** Cookie options: no maxAge or expires, so it is a session cookie. */
export const adminUnlockCookieOptions = {
  httpOnly: true,
  secure: true,
  sameSite: "strict" as const,
  path: ADMIN_UNLOCK_PATH,
};

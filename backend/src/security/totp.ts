import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

/**
 * Time-based one-time passwords (RFC 6238, on HOTP from RFC 4226), the codes
 * Microsoft Authenticator, Google Authenticator and 1Password show. HMAC-SHA1,
 * 6 digits, 30-second steps: the defaults every authenticator app expects.
 * No dependencies and no I/O, so tests run it against the RFC's vectors.
 */

export const TOTP_PERIOD = 30;
export const TOTP_DIGITS = 6;
export const TOTP_ISSUER = "Dailie Admin";

const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

/** RFC 4648 base32, upper case, no padding (what otpauth:// URIs carry). */
export function base32Encode(buf: Uint8Array) {
  let bits = 0;
  let value = 0;
  let out = "";
  for (const byte of buf) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += B32[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += B32[(value << (5 - bits)) & 31];
  return out;
}

/** Lenient decode: ignores case, spaces, dashes and padding (people type secrets by hand). */
export function base32Decode(text: string) {
  const clean = text.toUpperCase().replace(/[\s=-]/g, "");
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const ch of clean) {
    const i = B32.indexOf(ch);
    if (i < 0) throw new Error("Not a base32 secret.");
    value = (value << 5) | i;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

/** A new secret: 20 random bytes (160 bits, the RFC's recommendation for SHA-1), base32. */
export function newTotpSecret() {
  return base32Encode(randomBytes(20));
}

/** The 30-second step a moment falls in. */
export function totpStep(ms: number, period = TOTP_PERIOD) {
  return Math.floor(ms / 1000 / period);
}

/** HOTP (RFC 4226): HMAC-SHA1 over the 8-byte counter, dynamic truncation. */
export function hotp(key: Uint8Array, counter: number, digits = TOTP_DIGITS) {
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(counter));
  const mac = createHmac("sha1", key).update(msg).digest();
  const off = mac[mac.length - 1] & 0x0f;
  const bin = ((mac[off] & 0x7f) << 24) | (mac[off + 1] << 16) | (mac[off + 2] << 8) | mac[off + 3];
  return String(bin % 10 ** digits).padStart(digits, "0");
}

/** The code for a moment (RFC 6238), from a base32 secret. */
export function totp(secret: string, ms: number, digits = TOTP_DIGITS) {
  return hotp(base32Decode(secret), totpStep(ms), digits);
}

function sameCode(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/**
 * Check a typed code. Accepts the current step and one either side (clock
 * drift, a code typed just as it rolled over). Returns the matched step, or
 * null. A step at or below `lastUsedStep` is refused, so a code that already
 * opened the console can't be replayed, not even inside its own 30 seconds.
 * Every candidate is compared (constant time) whatever matched first.
 */
export function verifyTotp(secret: string, code: string, ms: number, lastUsedStep: number | null = null, window = 1) {
  const typed = String(code ?? "").replace(/\s/g, "");
  if (!/^\d{6}$/.test(typed)) return null;
  const key = base32Decode(secret);
  const now = totpStep(ms);
  let hit: number | null = null;
  for (let s = now - window; s <= now + window; s++) {
    if (s < 0) continue;
    const ok = sameCode(hotp(key, s), typed);
    if (ok && hit === null && (lastUsedStep === null || s > lastUsedStep)) hit = s;
  }
  return hit;
}

/**
 * The otpauth:// URI an authenticator app reads from the QR code. The label
 * is "Dailie Admin:<email>" so the app lists it under the issuer.
 */
export function otpauthUri(email: string, secret: string) {
  const issuer = encodeURIComponent(TOTP_ISSUER);
  return `otpauth://totp/${issuer}:${encodeURIComponent(email)}?secret=${secret}&issuer=${issuer}&algorithm=SHA1&digits=${TOTP_DIGITS}&period=${TOTP_PERIOD}`;
}

/** The secret in groups of four, easier to type into an app by hand. */
export function groupSecret(secret: string) {
  return secret.replace(/(.{4})/g, "$1 ").trim();
}

// ---- recovery codes ---------------------------------------------------------

const RC_ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789"; // no 0/o, 1/l/i
export const RECOVERY_CODE_COUNT = 8;

/** One recovery code: 10 characters (about 49 bits) as xxxxx-xxxxx. */
export function newRecoveryCode() {
  const bytes = randomBytes(10);
  let s = "";
  for (const b of bytes) s += RC_ALPHABET[b % RC_ALPHABET.length];
  return `${s.slice(0, 5)}-${s.slice(5)}`;
}

export function newRecoveryCodes(n = RECOVERY_CODE_COUNT) {
  const set = new Set<string>();
  while (set.size < n) set.add(newRecoveryCode());
  return [...set];
}

/** What a recovery code is stored as: SHA-256 of the code without case, spaces or dashes. */
export function hashRecoveryCode(code: string) {
  const canon = String(code ?? "").toLowerCase().replace(/[\s-]/g, "");
  return createHash("sha256").update(`dailie-admin-recovery:${canon}`).digest("hex");
}

export function looksLikeRecoveryCode(code: string) {
  return /^[a-z0-9]{10}$/.test(String(code ?? "").toLowerCase().replace(/[\s-]/g, ""));
}

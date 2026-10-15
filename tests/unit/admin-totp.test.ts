import { describe, it, expect } from "vitest";
import { randomBytes } from "node:crypto";
import {
  base32Decode,
  base32Encode,
  groupSecret,
  hashRecoveryCode,
  hotp,
  looksLikeRecoveryCode,
  newRecoveryCodes,
  newTotpSecret,
  otpauthUri,
  totp,
  totpStep,
  verifyTotp,
} from "@backend/security/totp";
import { ADMIN_IDLE_MS, ADMIN_MAX_MS, adminUnlockKey, readAdminUnlock, signAdminUnlock } from "@backend/security/admin-unlock";

// RFC 6238 appendix B, SHA-1 rows: the ASCII secret "12345678901234567890", 8 digits.
const RFC_SECRET = base32Encode(Buffer.from("12345678901234567890"));
const RFC_VECTORS: [number, string][] = [
  [59, "94287082"],
  [1111111109, "07081804"],
  [1111111111, "14050471"],
  [1234567890, "89005924"],
  [2000000000, "69279037"],
  [20000000000, "65353130"],
];

describe("TOTP (RFC 6238)", () => {
  it("matches the RFC's SHA-1 test vectors", () => {
    for (const [t, code] of RFC_VECTORS) expect(totp(RFC_SECRET, t * 1000, 8)).toBe(code);
  });

  it("matches RFC 4226's HOTP vectors (6 digits)", () => {
    const want = ["755224", "287082", "359152", "969429", "338314", "254676", "287922", "162583", "399871", "520489"];
    want.forEach((code, i) => expect(hotp(Buffer.from("12345678901234567890"), i)).toBe(code));
  });

  it("base32 round-trips and tolerates how people type it", () => {
    const raw = randomBytes(20);
    const s = base32Encode(raw);
    expect(s).toMatch(/^[A-Z2-7]{32}$/);
    expect(base32Decode(s).equals(raw)).toBe(true);
    expect(base32Decode(groupSecret(s).toLowerCase()).equals(raw)).toBe(true);
    expect(base32Encode(Buffer.from("foobar"))).toBe("MZXW6YTBOI");
    expect(() => base32Decode("not base32!")).toThrow();
    expect(newTotpSecret()).toMatch(/^[A-Z2-7]{32}$/);
  });

  it("accepts the current step and one either side, nothing further", () => {
    const secret = newTotpSecret();
    const now = 1_760_000_000_000;
    const step = totpStep(now);
    expect(verifyTotp(secret, totp(secret, now), now)).toBe(step);
    expect(verifyTotp(secret, totp(secret, now - 30_000), now)).toBe(step - 1);
    expect(verifyTotp(secret, totp(secret, now + 30_000), now)).toBe(step + 1);
    const far = totp(secret, now - 90_000);
    if (![-1, 0, 1].some((d) => totp(secret, now + d * 30_000) === far)) expect(verifyTotp(secret, far, now)).toBeNull();
  });

  it("refuses a step at or below the last one used (replay), and malformed input", () => {
    const secret = newTotpSecret();
    const now = 1_760_000_000_000;
    const step = totpStep(now);
    const code = totp(secret, now);
    expect(verifyTotp(secret, code, now, step)).toBeNull();
    expect(verifyTotp(secret, code, now, step - 1)).toBe(step);
    expect(verifyTotp(secret, "12345", now)).toBeNull();
    expect(verifyTotp(secret, "abcdef", now)).toBeNull();
    expect(verifyTotp(secret, "", now)).toBeNull();
    expect(verifyTotp(secret, ` ${code.slice(0, 3)} ${code.slice(3)} `, now)).toBe(step);
  });

  it("builds the otpauth URI authenticator apps read", () => {
    expect(otpauthUri("asha@studio.dev", "JBSWY3DPEHPK3PXP")).toBe(
      "otpauth://totp/Dailie%20Admin:asha%40studio.dev?secret=JBSWY3DPEHPK3PXP&issuer=Dailie%20Admin&algorithm=SHA1&digits=6&period=30",
    );
  });
});

describe("recovery codes", () => {
  it("are unique, readable, and hashed without case or dashes", () => {
    const codes = newRecoveryCodes();
    expect(codes).toHaveLength(8);
    expect(new Set(codes).size).toBe(8);
    for (const c of codes) {
      expect(c).toMatch(/^[a-z2-9]{5}-[a-z2-9]{5}$/);
      expect(looksLikeRecoveryCode(c)).toBe(true);
      expect(hashRecoveryCode(c)).toMatch(/^[0-9a-f]{64}$/);
      expect(hashRecoveryCode(c.toUpperCase().replace("-", " "))).toBe(hashRecoveryCode(c));
    }
    expect(looksLikeRecoveryCode("123456")).toBe(false);
  });
});

describe("admin unlock cookie", () => {
  const key = adminUnlockKey(randomBytes(32).toString("base64"));
  const uid = "6f1c7e3a-2b7d-4c55-9a51-1d2f3e4a5b6c";
  const t0 = 1_760_000_000_000;

  it("reads back what it signed, for the same user only", () => {
    const v = signAdminUnlock(key, { uid, iat: t0, seen: t0 });
    expect(readAdminUnlock(key, v, uid, t0 + 1000)).toEqual({ uid, iat: t0, seen: t0 });
    expect(readAdminUnlock(key, v, "someone-else", t0)).toBeNull();
    expect(readAdminUnlock(adminUnlockKey(randomBytes(32).toString("base64")), v, uid, t0)).toBeNull();
  });

  it("refuses a tampered cookie", () => {
    const v = signAdminUnlock(key, { uid, iat: t0, seen: t0 });
    const later = v.replace(`.${t0}.${t0}.`, `.${t0}.${t0 + ADMIN_IDLE_MS}.`);
    expect(later).not.toBe(v);
    expect(readAdminUnlock(key, later, uid, t0 + ADMIN_IDLE_MS)).toBeNull();
    expect(readAdminUnlock(key, "v1.x.1.2", uid, t0)).toBeNull();
    expect(readAdminUnlock(key, undefined, uid, t0)).toBeNull();
    expect(readAdminUnlock(key, "", uid, t0)).toBeNull();
  });

  it("expires after 15 idle minutes and after 8 hours whatever happens", () => {
    const v = signAdminUnlock(key, { uid, iat: t0, seen: t0 });
    expect(readAdminUnlock(key, v, uid, t0 + ADMIN_IDLE_MS - 1)).not.toBeNull();
    expect(readAdminUnlock(key, v, uid, t0 + ADMIN_IDLE_MS + 1)).toBeNull();
    const busy = signAdminUnlock(key, { uid, iat: t0, seen: t0 + ADMIN_MAX_MS - 1000 });
    expect(readAdminUnlock(key, busy, uid, t0 + ADMIN_MAX_MS - 500)).not.toBeNull();
    expect(readAdminUnlock(key, busy, uid, t0 + ADMIN_MAX_MS + 1)).toBeNull();
    const future = signAdminUnlock(key, { uid, iat: t0 + 3_600_000, seen: t0 + 3_600_000 });
    expect(readAdminUnlock(key, future, uid, t0)).toBeNull();
  });
});

import { describe, it, expect, beforeAll } from "vitest";
import { randomBytes } from "node:crypto";
import { formatINR, rupeesToPaise } from "@backend/domain/money";
import { classifyHost, SLUG_RE } from "@backend/domain/tenant";

beforeAll(() => {
  process.env.APP_ENCRYPTION_KEY = randomBytes(32).toString("base64");
});

describe("money", () => {
  it("parses rupees to integer paise without float error", () => {
    expect(rupeesToPaise("25000")).toBe(2500000);
    expect(rupeesToPaise("2,999.50")).toBe(299950);
    expect(rupeesToPaise("₹ 0.1")).toBe(10);
    expect(rupeesToPaise("19.99")).toBe(1999);
    expect(rupeesToPaise("1.005")).toBeNull();
    expect(rupeesToPaise("-5")).toBeNull();
    expect(rupeesToPaise("abc")).toBeNull();
    expect(rupeesToPaise("")).toBeNull();
  });
  it("formats INR", () => {
    expect(formatINR(2500000)).toBe("₹25,000");
    expect(formatINR(299950)).toBe("₹2,999.50");
  });
});

describe("tenant host routing", () => {
  const root = "dailies.app";
  it("classifies hosts", () => {
    expect(classifyHost("dailies.app", root)).toEqual({ kind: "platform" });
    expect(classifyHost("www.dailies.app", root)).toEqual({ kind: "platform" });
    expect(classifyHost("asha.dailies.app", root)).toEqual({ kind: "subdomain", slug: "asha" });
    expect(classifyHost("a.b.dailies.app", root)).toEqual({ kind: "platform" });
    expect(classifyHost("www.ashaedits.com", root)).toEqual({ kind: "custom", host: "www.ashaedits.com" });
    expect(classifyHost("my-app.vercel.app", root)).toEqual({ kind: "platform" });
  });
  it("works on localhost with ports", () => {
    expect(classifyHost("localhost:3000", "localhost:3000")).toEqual({ kind: "platform" });
    expect(classifyHost("asha.localhost:3000", "localhost:3000")).toEqual({ kind: "subdomain", slug: "asha" });
  });
  it("validates slugs", () => {
    expect(SLUG_RE.test("asha")).toBe(true);
    expect(SLUG_RE.test("asha-rao-edits")).toBe(true);
    expect(SLUG_RE.test("-asha")).toBe(false);
    expect(SLUG_RE.test("Asha")).toBe(false);
    expect(SLUG_RE.test("ab")).toBe(false);
  });
});

describe("secrets and tokens", async () => {
  const { encryptSecret, decryptSecret, hashToken, newToken } = await import("@backend/security/crypto");
  it("round-trips encrypted secrets and detects tampering", () => {
    const enc = encryptSecret("rzp_secret_value");
    expect(enc).not.toContain("rzp_secret_value");
    expect(decryptSecret(enc)).toBe("rzp_secret_value");
    const buf = Buffer.from(enc, "base64");
    buf[buf.length - 1] ^= 1;
    expect(() => decryptSecret(buf.toString("base64"))).toThrow();
  });
  it("tokens are long, url-safe and only stored hashed", () => {
    const t = newToken();
    expect(t).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(hashToken(t)).toMatch(/^[0-9a-f]{64}$/);
    expect(hashToken(t)).not.toBe(t);
  });
});

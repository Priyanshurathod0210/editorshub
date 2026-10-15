import { describe, it, expect } from "vitest";
import { canonicalCode, codeHint, earlyAccessFlag, hashEarlyAccessCode, mayEnter, newEarlyAccessCode } from "@backend/domain/early-access";

describe("early access codes", () => {
  it("are 10 unambiguous characters shown as XXXXX-XXXXX, and don't repeat", () => {
    const seen = new Set<string>();
    for (let i = 0; i < 500; i++) {
      const c = newEarlyAccessCode();
      expect(c).toMatch(/^[A-HJKMNP-Z2-9]{5}-[A-HJKMNP-Z2-9]{5}$/);
      seen.add(c);
    }
    expect(seen.size).toBe(500);
  });

  it("hash the same whatever the case, spaces or dashes typed", () => {
    const h = hashEarlyAccessCode("ABCDE-FGHJK");
    expect(h).toMatch(/^[0-9a-f]{64}$/);
    expect(hashEarlyAccessCode(" abcde fghjk ")).toBe(h);
    expect(hashEarlyAccessCode("abcdefghjk")).toBe(h);
    expect(hashEarlyAccessCode("ABCDE-FGHJX")).not.toBe(h);
  });

  it("reject input that can't be a code, and hint with the last four", () => {
    expect(canonicalCode("abc")).toBe("");
    expect(canonicalCode("x".repeat(40))).toBe("");
    expect(codeHint("ABCDE-FGHJK")).toBe("FGHJK".slice(-4));
  });
});

describe("EARLY_ACCESS switch", () => {
  it("is on unless turned off", () => {
    expect(earlyAccessFlag(undefined)).toBe(true);
    expect(earlyAccessFlag("")).toBe(true);
    expect(earlyAccessFlag("on")).toBe(true);
    expect(earlyAccessFlag("OFF")).toBe(false);
    expect(earlyAccessFlag(" off ")).toBe(false);
    expect(earlyAccessFlag("false")).toBe(false);
    expect(earlyAccessFlag("0")).toBe(false);
  });

  it("lets existing accounts and approved emails through, nobody else", () => {
    expect(mayEnter("account")).toBe(true);
    expect(mayEnter("approved")).toBe(true);
    expect(mayEnter("requested")).toBe(false);
    expect(mayEnter("declined")).toBe(false);
    expect(mayEnter("none")).toBe(false);
  });
});

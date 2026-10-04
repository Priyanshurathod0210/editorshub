import { describe, it, expect, beforeAll } from "vitest";
import { randomBytes } from "node:crypto";
import { formatBytes, GB } from "@backend/billing/storage-quota";

beforeAll(() => {
  process.env.APP_ENCRYPTION_KEY = randomBytes(32).toString("base64");
});

describe("storage quota formatting", () => {
  it("formats sizes for people", () => {
    expect(formatBytes(512 * 1024)).toBe("512 KB");
    expect(formatBytes(300 * 1024 ** 2)).toBe("300 MB");
    expect(formatBytes(2.5 * GB)).toBe("2.5 GB");
    expect(formatBytes(250 * GB)).toBe("250 GB");
  });
});

describe("custom domain proof", async () => {
  const { domainToken, verificationRecord, verifyDomainOwnership } = await import("@backend/domain/custom-domain");
  it("gives each editor a stable, distinct token", () => {
    expect(domainToken("a")).toBe(domainToken("a"));
    expect(domainToken("a")).not.toBe(domainToken("b"));
    expect(domainToken("a")).toMatch(/^[0-9a-f]{32}$/);
  });
  it("asks for a TXT record under _dailies.<domain>", () => {
    expect(verificationRecord("a", "www.example.com")).toEqual({ name: "_dailies.www.example.com", value: `dailies-verify=${domainToken("a")}` });
  });
  it("refuses a domain with no proof record", async () => {
    expect(await verifyDomainOwnership("a", "no-such-subdomain-for-dailies-tests.invalid")).toBe(false);
  });
});

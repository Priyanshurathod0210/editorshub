import { describe, it, expect, beforeAll, vi } from "vitest";
import { randomBytes } from "node:crypto";

// A stand-in DNS: each test publishes the TXT records it needs.
const txt = new Map<string, string[][]>();
vi.mock("node:dns/promises", () => ({
  resolveTxt: async (name: string) => {
    const records = txt.get(name);
    if (!records) throw Object.assign(new Error(`queryTxt ENOTFOUND ${name}`), { code: "ENOTFOUND" });
    return records;
  },
}));

beforeAll(() => {
  process.env.APP_ENCRYPTION_KEY = randomBytes(32).toString("base64");
});

describe("custom domain proof across the rename to Dailie", async () => {
  const { domainToken, verifyDomainOwnership } = await import("@backend/domain/custom-domain");

  it("accepts the current record", async () => {
    txt.clear();
    txt.set("_dailie.film.example", [[`dailie-verify=${domainToken("ed1")}`]]);
    expect(await verifyDomainOwnership("ed1", "film.example")).toBe(true);
  });

  it("still accepts the record editors were asked for before the rename", async () => {
    txt.clear();
    txt.set("_dailies.film.example", [[`dailies-verify=${domainToken("ed1")}`]]);
    expect(await verifyDomainOwnership("ed1", "film.example")).toBe(true);
  });

  it("joins a value split across TXT chunks", async () => {
    txt.clear();
    const value = `dailie-verify=${domainToken("ed1")}`;
    txt.set("_dailie.film.example", [[value.slice(0, 20), value.slice(20)]]);
    expect(await verifyDomainOwnership("ed1", "film.example")).toBe(true);
  });

  it("refuses another editor's token, and a record under the wrong name", async () => {
    txt.clear();
    txt.set("_dailie.film.example", [[`dailie-verify=${domainToken("ed2")}`]]);
    txt.set("_dailies.film.example", [[`dailie-verify=${domainToken("ed1")}`]]);
    expect(await verifyDomainOwnership("ed1", "film.example")).toBe(false);
  });
});

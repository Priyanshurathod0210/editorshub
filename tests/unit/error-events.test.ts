import { describe, it, expect, vi } from "vitest";
import { cleanPath, cleanStack, fingerprint, recordErrorWith, scrub, toErrorRow, topFrame } from "@backend/observability/errors";

describe("error event shaping", () => {
  it("scrubs secrets and personal data", () => {
    const jwt = "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dozjgNryP4J3jVmNHl0w5N_XgL0n3I9PlFUP0THsR8U";
    const out = scrub(`auth ${jwt} key rzp_live_abcdefgh1234 Bearer abc.def.ghi password=hunter22 mail me at asha@studio.in ${"A".repeat(43)} https://x.dev/cb?code=123456`);
    expect(out).not.toContain(jwt);
    expect(out).not.toContain("rzp_live_abcdefgh1234");
    expect(out).not.toContain("hunter22");
    expect(out).not.toContain("asha@studio.in");
    expect(out).not.toContain("A".repeat(43));
    expect(out).not.toContain("code=123456");
    expect(out).toContain("https://x.dev/cb?[query]");
  });

  it("keeps UUIDs readable", () => {
    const id = "3f2b8c1e-9a4d-4e2b-8c1e-9a4d4e2b8c1e";
    expect(scrub(`deliverable ${id} missing`)).toContain(id);
  });

  it("cleans paths: no origin, query or portal token", () => {
    expect(cleanPath("https://dailie.si/dashboard/clients?tab=x#y")).toBe("/dashboard/clients");
    expect(cleanPath("/c/AbCdEfGhIjKlMnOpQrStUvWxYz0123456789_-abcd/d/1")).toBe("/c/[token]/d/1");
    expect(cleanPath("/o/sometoken")).toBe("/o/[token]");
    expect(cleanPath("/x/" + "a/".repeat(400))?.length).toBe(500);
    expect(cleanPath(null)).toBeNull();
  });

  it("caps stacks at 40 lines", () => {
    const stack = Array.from({ length: 100 }, (_, i) => `    at fn${i} (file.js:${i}:1)`).join("\n");
    expect(cleanStack(stack)?.split("\n")).toHaveLength(40);
  });

  it("groups the same error at the same place, regardless of ids, numbers and line numbers", () => {
    const s1 = "TypeError: x\n    at render (https://a.dev/_next/static/chunks/page-3f9a1b2c.js:10:20)";
    const s2 = "TypeError: x\n    at render (https://b.dev/_next/static/chunks/page-77aa88bb.js:11:5)";
    expect(topFrame(s1)).toBe(topFrame(s2));
    expect(fingerprint("client", "Invoice 3f2b8c1e-9a4d-4e2b-8c1e-9a4d4e2b8c1e not found (42)", s1)).toBe(
      fingerprint("client", "Invoice 0a2b8c1e-9a4d-4e2b-8c1e-9a4d4e2b8c1f not found (7)", s2),
    );
    expect(fingerprint("client", "a", s1)).not.toBe(fingerprint("server", "a", s1));
    expect(fingerprint("client", "a", s1)).not.toBe(fingerprint("client", "a", "at other (x.js:1:1)"));
    expect(fingerprint("client", "a")).toMatch(/^[0-9a-f]{32}$/);
  });

  it("builds a row with a server-made fingerprint and drops a bad editor id", () => {
    const row = toErrorRow({ source: "client", message: "  boom\n  bang ", digest: "abc<script>", editorId: "nope", path: "/dashboard?x=1" });
    expect(row).toMatchObject({ p_source: "client", p_message: "boom bang", p_digest: "abcscript", p_editor: null, p_path: "/dashboard" });
  });

  it("recording never throws, even when the database does", async () => {
    const err = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const throwing = { rpc: () => { throw new Error("down"); } };
    expect(await recordErrorWith(throwing, { source: "worker", message: "x" })).toBe(false);
    const failing = { rpc: async () => ({ error: { message: "nope" } }) };
    expect(await recordErrorWith(failing, { source: "worker", message: "x" })).toBe(false);
    const rpc = vi.fn(async () => ({ error: null }));
    expect(await recordErrorWith({ rpc }, { source: "worker", message: "x" })).toBe(true);
    expect(rpc).toHaveBeenCalledWith("record_error_event", expect.objectContaining({ p_source: "worker", p_message: "x" }));
    err.mockRestore();
  });
});

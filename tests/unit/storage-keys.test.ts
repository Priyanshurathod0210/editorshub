import { describe, it, expect, beforeAll } from "vitest";
import { randomBytes, randomUUID } from "node:crypto";
import { readStorageConfig, regionFromEndpoint } from "@backend/storage/config";
import { attachmentDisposition, isPublicMediaPath, mediaContentType, objectKey, partLength, partSizeFor, splitKey } from "@backend/storage/keys";

beforeAll(() => {
  process.env.APP_ENCRYPTION_KEY = randomBytes(32).toString("base64");
});

describe("storage config", () => {
  it("stays on Supabase until S3 is configured", () => {
    expect(readStorageConfig({})).toEqual({ driver: "supabase" });
  });

  it("switches to S3 when the bucket is set, reading the region from a B2 endpoint", () => {
    const c = readStorageConfig({ S3_ENDPOINT: "s3.us-east-005.backblazeb2.com/", S3_BUCKET: "dailie", S3_ACCESS_KEY_ID: "k", S3_SECRET_ACCESS_KEY: "s" });
    expect(c).toEqual({ driver: "s3", endpoint: "https://s3.us-east-005.backblazeb2.com", region: "us-east-005", bucket: "dailie", accessKeyId: "k", secretAccessKey: "s" });
  });

  it("names exactly what's missing", () => {
    expect(() => readStorageConfig({ STORAGE_DRIVER: "s3", S3_BUCKET: "x" })).toThrow(/S3_ENDPOINT, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY are missing/);
    expect(() => readStorageConfig({ STORAGE_DRIVER: "ftp" })).toThrow(/must be "s3" or "supabase"/);
  });

  it("an explicit supabase setting wins over leftover S3 variables", () => {
    expect(readStorageConfig({ STORAGE_DRIVER: "supabase", S3_BUCKET: "x" })).toEqual({ driver: "supabase" });
  });

  it("only reads regions from real B2 hosts", () => {
    expect(regionFromEndpoint("https://s3.eu-central-003.backblazeb2.com")).toBe("eu-central-003");
    expect(regionFromEndpoint("https://abc.r2.cloudflarestorage.com")).toBeNull();
    expect(regionFromEndpoint("not a url")).toBeNull();
  });
});

describe("object keys", () => {
  it("maps logical buckets to folders of one bucket and back", () => {
    expect(objectKey("masters", "e/d/x.mp4")).toBe("masters/e/d/x.mp4");
    expect(splitKey("masters/e/d/x.mp4")).toEqual({ bucket: "masters", path: "e/d/x.mp4" });
    expect(splitKey("other/e/x")).toBeNull();
    expect(splitKey("masters/")).toBeNull();
  });

  it("serves only the public folders through /api/media", () => {
    const e = randomUUID();
    expect(isPublicMediaPath(`${e}/avatar/${randomUUID()}.png`)).toBe(true);
    expect(isPublicMediaPath(`${e}/work-video/${randomUUID()}/kq3x.mp4`)).toBe(true);
    // private originals, other buckets' layouts, traversal and junk
    expect(isPublicMediaPath(`${e}/portfolio/${randomUUID()}.mov`)).toBe(false);
    expect(isPublicMediaPath(`${e}/${randomUUID()}/${randomUUID()}.mp4`)).toBe(false);
    expect(isPublicMediaPath(`${e}/avatar/../../masters/x.mp4`)).toBe(false);
    expect(isPublicMediaPath(`${e}/avatar//x.png`)).toBe(false);
    expect(isPublicMediaPath(`not-a-uuid/avatar/x.png`)).toBe(false);
    expect(isPublicMediaPath(`${e}/avatar/x.png?x=1`)).toBe(false);
  });

  it("knows media types and writes safe download headers", () => {
    expect(mediaContentType("a/b.MP4")).toBe("video/mp4");
    expect(mediaContentType("a/b.exe")).toBe("application/octet-stream");
    expect(attachmentDisposition('Final "cut"\r\nX-Evil: 1.mp4')).toBe('attachment; filename="Final cutX-Evil 1.mp4"');
  });
});

describe("multipart sizing", () => {
  const MB = 1024 * 1024;
  it("uses 16 MB parts for ordinary files and grows them to stay under 10,000 parts", () => {
    expect(partSizeFor(100 * MB)).toBe(16 * MB);
    const tb = 1024 ** 4;
    const ps = partSizeFor(tb);
    expect(ps % MB).toBe(0);
    expect(Math.ceil(tb / ps)).toBeLessThanOrEqual(9_000);
  });

  it("gives every part its exact length, the last one the remainder", () => {
    const size = 50 * MB + 123;
    const ps = 16 * MB;
    expect([1, 2, 3, 4].map((n) => partLength(size, ps, n))).toEqual([ps, ps, ps, 2 * MB + 123]);
    expect([1, 2, 3, 4].reduce((a, n) => a + partLength(size, ps, n), 0)).toBe(size);
    expect(() => partLength(size, ps, 5)).toThrow(/out of range/);
    expect(() => partLength(size, ps, 0)).toThrow(/out of range/);
  });
});

describe("upload tickets", async () => {
  const { readTicket, signTicket } = await import("@backend/storage/uploads");
  const t = { v: 1 as const, b: "masters" as const, p: "e/portfolio/x.mp4", u: "upload-1", s: 100, ps: 16, e: "editor-a", x: Math.floor(Date.now() / 1000) + 60 };

  it("round-trips for the editor it was issued to", () => {
    expect(readTicket(signTicket(t), "editor-a")).toEqual(t);
  });

  it("refuses another editor, an expired ticket and any tampering", () => {
    expect(() => readTicket(signTicket(t), "editor-b")).toThrow(/different account/);
    expect(() => readTicket(signTicket({ ...t, x: 1 }), "editor-a")).toThrow(/expired/);
    const [body, mac] = signTicket(t).split(".");
    const forged = Buffer.from(JSON.stringify({ ...t, s: 10 ** 12 })).toString("base64url");
    expect(() => readTicket(`${forged}.${mac}`, "editor-a")).toThrow(/isn't valid/);
    expect(() => readTicket(`${body}.${mac}.x`, "editor-a")).toThrow(/isn't valid/);
    expect(() => readTicket("garbage", "editor-a")).toThrow(/isn't valid/);
  });
});

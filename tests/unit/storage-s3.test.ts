import { describe, it, expect, beforeAll } from "vitest";
import { randomBytes, randomUUID } from "node:crypto";

/**
 * The S3 driver and browser-upload flow against a real S3-compatible server.
 * Runs when S3_TEST_ENDPOINT points at one, e.g. a local moto server:
 *   pip install "moto[server]" && moto_server -p 5055
 *   S3_TEST_ENDPOINT=http://127.0.0.1:5055 npx vitest run tests/unit/storage-s3.test.ts
 * Skipped otherwise (CI has no S3 server). Live B2 is checked by
 * `npm run storage:setup`.
 */
const endpoint = process.env.S3_TEST_ENDPOINT;
const MB = 1024 * 1024;

describe.skipIf(!endpoint)("S3 storage (Backblaze B2 compatible)", async () => {
  const bucket = `dailie-test-${randomUUID().slice(0, 8)}`;
  Object.assign(process.env, {
    APP_ENCRYPTION_KEY: randomBytes(32).toString("base64"),
    NEXT_PUBLIC_APP_URL: "https://dailie.test",
    STORAGE_DRIVER: "s3",
    S3_ENDPOINT: endpoint,
    S3_REGION: "us-east-1",
    S3_BUCKET: bucket,
    S3_ACCESS_KEY_ID: "test",
    S3_SECRET_ACCESS_KEY: "test",
  });
  const { storage, partLength } = await import("@backend/storage");
  const up = await import("@backend/storage/uploads");
  const { CreateBucketCommand, PutBucketVersioningCommand } = await import("@aws-sdk/client-s3");
  type S3Driver = import("@backend/storage/s3").S3Driver;
  const editor = randomUUID();

  beforeAll(async () => {
    const d = storage() as S3Driver;
    await d.client.send(new CreateBucketCommand({ Bucket: bucket }));
    // B2 keeps every version of a file; make the test bucket behave the same.
    await d.client.send(new PutBucketVersioningCommand({ Bucket: bucket, VersioningConfiguration: { Status: "Enabled" } }));
  });

  it("puts, sizes, lists, links and deletes files under each logical bucket", async () => {
    const s = storage();
    expect(s.kind).toBe("s3");
    await s.put("previews", `${editor}/d/v/preview.mp4`, new Uint8Array(1000), "video/mp4");
    await s.put("previews", `${editor}/d/v/poster.jpg`, new Uint8Array(200), "image/jpeg");
    await s.put("public-assets", `${editor}/avatar/a.png`, new Uint8Array(50), "image/png");
    // Same path in another logical bucket is a different object.
    await s.put("masters", `${editor}/d/v/preview.mp4`, new Uint8Array(7), "video/mp4");

    expect(await s.head("previews", `${editor}/d/v/preview.mp4`)).toEqual({ size: 1000 });
    expect(await s.head("previews", `${editor}/missing.mp4`)).toBeNull();
    expect(await s.prefixBytes("previews", editor)).toBe(1200);
    expect(await s.prefixBytes("masters", editor)).toBe(7);
    // A prefix is a folder: editor "abc" never counts editor "abcd".
    expect(await s.prefixBytes("previews", editor.slice(0, 10))).toBe(0);
    expect((await s.list("previews", `${editor}/d/`)).map((o) => o.path).sort()).toEqual([`${editor}/d/v/poster.jpg`, `${editor}/d/v/preview.mp4`]);

    const link = await s.signedGetUrl("previews", `${editor}/d/v/poster.jpg`, 60, "My Poster.jpg");
    const res = await fetch(link!);
    expect(res.status).toBe(200);
    expect((await res.arrayBuffer()).byteLength).toBe(200);
    expect(res.headers.get("content-disposition")).toBe('attachment; filename="My Poster.jpg"');
    expect(s.publicUrl(`${editor}/avatar/a.png`)).toBe(`https://dailie.test/api/media/${editor}/avatar/a.png`);

    // Overwrite makes a second version; removing deletes every version.
    await s.put("previews", `${editor}/d/v/poster.jpg`, new Uint8Array(300), "image/jpeg");
    await s.remove("previews", [`${editor}/d/v/poster.jpg`]);
    expect(await s.head("previews", `${editor}/d/v/poster.jpg`)).toBeNull();
    const d = s as S3Driver;
    const { ListObjectVersionsCommand } = await import("@aws-sdk/client-s3");
    const left = await d.client.send(new ListObjectVersionsCommand({ Bucket: bucket, Prefix: `previews/${editor}/d/v/poster.jpg` }));
    expect([...(left.Versions ?? []), ...(left.DeleteMarkers ?? [])]).toHaveLength(0);

    expect(await s.removePrefix("previews", editor)).toBe(1);
    expect(await s.prefixBytes("previews", editor)).toBe(0);
    expect(await s.prefixBytes("masters", editor)).toBe(7);
  });

  it("uploads a small file with one presigned PUT signed for its size and type", async () => {
    const body = randomBytes(5000);
    const plan = await up.beginUpload({ bucket: "public-assets", path: `${editor}/thumbnail/t.png`, contentType: "image/png", size: body.length, editorId: editor });
    expect(plan).toMatchObject({ driver: "s3", mode: "single" });
    if (plan.driver !== "s3" || plan.mode !== "single") throw new Error("expected single");
    const signed = new URL(plan.url).searchParams.get("X-Amz-SignedHeaders") ?? "";
    expect(signed.split(";")).toEqual(expect.arrayContaining(["content-length", "content-type", "host"]));
    expect(plan.url).not.toMatch(/x-amz-checksum|x-amz-sdk-checksum/i);
    const put = await fetch(plan.url, { method: "PUT", body, headers: plan.headers });
    expect(put.status).toBe(200);
    expect(await storage().head("public-assets", `${editor}/thumbnail/t.png`)).toEqual({ size: 5000 });
  });

  it("uploads a large file in parts, resumes, and refuses to complete with parts missing", async () => {
    const size = 40 * MB + 777; // 3 parts of 16 MB / 16 MB / 8 MB + change
    const file = randomBytes(size);
    const path = `${editor}/portfolio/${randomUUID()}.mp4`;
    const plan = await up.beginUpload({ bucket: "masters", path, contentType: "video/mp4", size, editorId: editor });
    if (plan.driver !== "s3" || plan.mode !== "multipart") throw new Error("expected multipart");
    expect(plan.partCount).toBe(3);
    const t = up.readTicket(plan.ticket, editor);

    const urls = await up.signParts(t, [1, 2, 3]);
    for (const u of urls) {
      expect(new URL(u.url).searchParams.get("X-Amz-SignedHeaders")?.split(";")).toContain("content-length");
      expect(u.url).not.toMatch(/x-amz-checksum|x-amz-sdk-checksum/i);
    }
    const sendPart = async (n: number) => {
      const start = (n - 1) * plan.partSize;
      const res = await fetch(urls.find((u) => u.n === n)!.url, { method: "PUT", body: file.subarray(start, start + partLength(t.s, t.ps, n)) });
      expect(res.status).toBe(200);
    };

    // An interrupted upload: only parts 1 and 3 arrived.
    await sendPart(1);
    await sendPart(3);
    expect(await up.uploadedParts(t)).toEqual([1, 3]);
    await expect(up.completeUpload(t)).rejects.toThrow(/1 of 3 parts missing/);

    // Resume sends only part 2, then completes.
    await sendPart(2);
    expect(await up.uploadedParts(t)).toEqual([1, 2, 3]);
    expect(await up.completeUpload(t)).toEqual({ path, size });
    expect(await storage().head("masters", path)).toEqual({ size });
    const back = Buffer.from(await (await fetch((await storage().signedGetUrl("masters", path, 60))!)).arrayBuffer());
    expect(back.equals(file)).toBe(true);
  }, 120_000);

  it("cancels abandoned multipart uploads", async () => {
    const plan = await up.beginUpload({ bucket: "masters", path: `${editor}/abandoned.mp4`, contentType: "video/mp4", size: 40 * MB, editorId: editor });
    if (plan.driver !== "s3" || plan.mode !== "multipart") throw new Error("expected multipart");
    expect(await up.abortStaleUploads(-1000)).toBeGreaterThanOrEqual(1);
    await expect(up.uploadedParts(up.readTicket(plan.ticket, editor))).rejects.toThrow();
  });
});

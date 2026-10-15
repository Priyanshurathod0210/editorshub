/**
 * Pure helpers for where files live. No I/O, no secrets, so they're shared by
 * the web app, the worker, the scripts and the tests.
 *
 * Dailie keeps four logical buckets. On Supabase Storage they are four real
 * buckets; on an S3-compatible store (Backblaze B2, Cloudflare R2) they are
 * four top-level folders of ONE private bucket, so the object key is
 * `<bucket>/<path>`. Paths themselves are the same on both, which is what
 * lets `npm run storage:migrate` copy files across without touching the
 * database rows that point at them.
 */

export const BUCKETS = ["masters", "previews", "public-assets", "shop-files"] as const;
export type Bucket = (typeof BUCKETS)[number];

export function isBucket(v: string): v is Bucket {
  return (BUCKETS as readonly string[]).includes(v);
}

/** S3 object key for a logical bucket + path. */
export function objectKey(bucket: Bucket, path: string) {
  return `${bucket}/${path}`;
}

/** Inverse of objectKey; null for anything outside the four buckets. */
export function splitKey(key: string): { bucket: Bucket; path: string } | null {
  const i = key.indexOf("/");
  if (i <= 0) return null;
  const bucket = key.slice(0, i);
  const path = key.slice(i + 1);
  return isBucket(bucket) && path ? { bucket, path } : null;
}

const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";

/**
 * The public-assets folders that may be served to anyone through
 * /api/media. Everything else (masters, previews, shop files, and the
 * originals of portfolio videos before they're converted) is private.
 */
const PUBLIC_PATH = new RegExp(`^${UUID}/(avatar|thumbnail|cover|work-video)/[A-Za-z0-9._/-]{1,200}$`);

export function isPublicMediaPath(path: string) {
  return PUBLIC_PATH.test(path) && !path.includes("..") && !path.includes("//");
}

/** Where an editor's portfolio video originals wait for the worker (private). */
export function portfolioSourcePrefix(editorId: string) {
  return `${editorId}/portfolio/`;
}

/**
 * Where an editor's own UPI QR image lives (masters/, so private). The client
 * portal signs a short link to it after resolving the client's token.
 */
export function payoutQrPrefix(editorId: string) {
  return `${editorId}/payout/`;
}

/** Where the converted web copy and poster of one project's video live (public). */
export function portfolioVideoPrefix(editorId: string, projectId: string) {
  return `${editorId}/work-video/${projectId}/`;
}

/** Content types we're willing to serve publicly for a given extension. */
const MEDIA_TYPES: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
  svg: "image/svg+xml",
  mp4: "video/mp4",
  webm: "video/webm",
  mov: "video/quicktime",
};

export function mediaContentType(path: string) {
  const ext = path.match(/\.([a-z0-9]+)$/i)?.[1]?.toLowerCase() ?? "";
  return MEDIA_TYPES[ext] ?? "application/octet-stream";
}

/**
 * Safe `Content-Disposition` for a download name. The name is reduced to
 * plain characters first, so nothing a user typed can break the header.
 */
export function attachmentDisposition(name: string) {
  const clean = name.replace(/[^\w\-. ]+/g, "").trim() || "download";
  return `attachment; filename="${clean}"`;
}

/**
 * Multipart part size for a file: at least 16 MB (B2 and S3 need 5 MB), and
 * large enough that even a 1 TB file stays under the 10,000-part limit.
 * Rounded to whole MB so every part but the last has the same size.
 */
export function partSizeFor(size: number) {
  const MB = 1024 * 1024;
  const min = 16 * MB;
  const needed = Math.ceil(size / 9_000);
  return Math.max(min, Math.ceil(needed / MB) * MB);
}

/** Exact byte length of part n (1-based) of a file split into partSize parts. */
export function partLength(size: number, partSize: number, n: number) {
  const count = Math.ceil(size / partSize);
  if (n < 1 || n > count) throw new Error(`Part ${n} is out of range.`);
  return n < count ? partSize : size - partSize * (count - 1);
}

/**
 * Which file store Dailie uses, read from the environment.
 *
 *   STORAGE_DRIVER=s3       Backblaze B2 (or any S3-compatible store, e.g.
 *                           Cloudflare R2) using the S3_* variables below.
 *   STORAGE_DRIVER=supabase Supabase Storage (the original setup).
 *
 * When STORAGE_DRIVER is unset, s3 is used if S3_BUCKET is set, otherwise
 * Supabase. So deploying this code changes nothing until the S3 variables
 * are added, and adding them is the whole switch.
 */

export type S3Config = {
  endpoint: string;
  region: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
};

export type StorageConfig = { driver: "supabase" } | ({ driver: "s3" } & S3Config);

/** B2 endpoints carry their region: https://s3.<region>.backblazeb2.com */
export function regionFromEndpoint(endpoint: string) {
  try {
    const host = new URL(endpoint).hostname;
    return host.match(/^s3\.([a-z0-9-]+)\.backblazeb2\.com$/)?.[1] ?? null;
  } catch {
    return null;
  }
}

export function readStorageConfig(e: Record<string, string | undefined> = process.env): StorageConfig {
  const wanted = (e.STORAGE_DRIVER ?? (e.S3_BUCKET ? "s3" : "supabase")).trim().toLowerCase();
  if (wanted === "supabase") return { driver: "supabase" };
  if (wanted !== "s3") throw new Error(`STORAGE_DRIVER must be "s3" or "supabase", not "${wanted}".`);

  const missing = ["S3_ENDPOINT", "S3_BUCKET", "S3_ACCESS_KEY_ID", "S3_SECRET_ACCESS_KEY"].filter((k) => !e[k]?.trim());
  if (missing.length) throw new Error(`Storage is set to S3 but ${missing.join(", ")} ${missing.length === 1 ? "is" : "are"} missing. See docs/STORAGE.md.`);

  let endpoint = e.S3_ENDPOINT!.trim().replace(/\/+$/, "");
  if (!/^https?:\/\//.test(endpoint)) endpoint = `https://${endpoint}`;
  const region = e.S3_REGION?.trim() || regionFromEndpoint(endpoint) || "auto";
  return {
    driver: "s3",
    endpoint,
    region,
    bucket: e.S3_BUCKET!.trim(),
    accessKeyId: e.S3_ACCESS_KEY_ID!.trim(),
    secretAccessKey: e.S3_SECRET_ACCESS_KEY!.trim(),
  };
}

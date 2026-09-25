import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

/** Short-lived signed URL for a private object. */
export async function signedUrl(bucket: "masters" | "previews" | "shop-files", path: string | null, ttlSeconds: number, downloadName?: string) {
  if (!path) return null;
  const { data, error } = await createAdminClient()
    .storage.from(bucket)
    .createSignedUrl(path, ttlSeconds, downloadName ? { download: downloadName } : undefined);
  if (error) {
    console.error("[storage.sign]", bucket, error.message);
    return null;
  }
  return data.signedUrl;
}

/** Previews stream for a working session; downloads are one-click fresh links. */
export const PREVIEW_TTL = 60 * 60 * 2;
export const DOWNLOAD_TTL = 60;

export function downloadName(title: string, ext: string) {
  return `${title.replace(/[^\w\- ]+/g, "").trim().replace(/\s+/g, "-").slice(0, 80) || "delivery"}.${ext}`;
}

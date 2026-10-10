import "server-only";
import { storage } from "../storage";

/** Short-lived signed URL for a private object (Backblaze B2 or Supabase, see backend/src/storage). */
export async function signedUrl(bucket: "masters" | "previews" | "shop-files", path: string | null, ttlSeconds: number, downloadName?: string) {
  return storage().signedGetUrl(bucket, path, ttlSeconds, downloadName);
}

/** Previews stream for a working session; downloads are one-click fresh links. */
export const PREVIEW_TTL = 60 * 60 * 2;
export const DOWNLOAD_TTL = 60;

export function downloadName(title: string, ext: string) {
  return `${title.replace(/[^\w\- ]+/g, "").trim().replace(/\s+/g, "-").slice(0, 80) || "delivery"}.${ext}`;
}

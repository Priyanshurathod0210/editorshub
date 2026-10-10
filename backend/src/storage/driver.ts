import type { Bucket } from "./keys";

/**
 * What the app needs from a file store. Two implementations: S3-compatible
 * (Backblaze B2, R2) and Supabase Storage. Paths are always the logical
 * `<bucket>` + `<path>` pair; drivers map them to their own layout.
 */
export interface StorageDriver {
  readonly kind: "s3" | "supabase";

  /** Short-lived GET link for a private object. Null when the path is empty. */
  signedGetUrl(bucket: Bucket, path: string | null, ttlSeconds: number, downloadName?: string): Promise<string | null>;

  /** Server-side upload of a whole file held in memory (worker outputs, scripts). */
  put(bucket: Bucket, path: string, body: Uint8Array, contentType: string, cacheControl?: string): Promise<void>;

  /** Size of one object, or null when it doesn't exist. */
  head(bucket: Bucket, path: string): Promise<{ size: number } | null>;

  /** Every object under a folder, with its size. */
  list(bucket: Bucket, prefix: string): Promise<{ path: string; size: number }[]>;

  /** Total bytes under a folder (used for plan storage limits). */
  prefixBytes(bucket: Bucket, prefix: string): Promise<number>;

  /** Permanently deletes these objects. Missing ones are ignored. */
  remove(bucket: Bucket, paths: string[]): Promise<void>;

  /** Permanently deletes everything under a folder. Returns how many objects went. */
  removePrefix(bucket: Bucket, prefix: string): Promise<number>;

  /** Stable public URL for a public-assets path. */
  publicUrl(path: string): string;
}

/** How the browser should send one upload, as handed out by /api/uploads/sign. */
export type UploadPlan =
  | { driver: "supabase"; bucket: Bucket; path: string; token: string }
  | { driver: "s3"; mode: "single"; path: string; url: string; headers: Record<string, string> }
  | { driver: "s3"; mode: "multipart"; path: string; ticket: string; partSize: number; partCount: number };

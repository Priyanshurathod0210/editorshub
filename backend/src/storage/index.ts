import "server-only";
import { createAdminClient } from "../db/admin";
import { env } from "../config/env";
import { readStorageConfig } from "./config";
import type { StorageDriver } from "./driver";
import { S3Driver } from "./s3";
import { SupabaseDriver } from "./supabase";

let cached: StorageDriver | null = null;

/** The configured file store (see config.ts). One instance per process. */
export function storage(): StorageDriver {
  if (cached) return cached;
  const c = readStorageConfig();
  cached = c.driver === "s3" ? new S3Driver(c, env.appUrl()) : new SupabaseDriver(createAdminClient);
  return cached;
}

export function s3Storage(): S3Driver | null {
  const s = storage();
  return s instanceof S3Driver ? s : null;
}

export type { StorageDriver, UploadPlan } from "./driver";
export * from "./keys";

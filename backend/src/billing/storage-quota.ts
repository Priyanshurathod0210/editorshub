import "server-only";
import { createAdminClient } from "../db/admin";

/**
 * Storage used by an editor, counted from what they upload: master versions
 * (the bulk) plus shop files and public assets read from Storage metadata.
 * Previews are ours to regenerate, so they don't count against the plan.
 */
export async function storageUsedBytes(editorId: string): Promise<number> {
  const admin = createAdminClient();
  let total = 0;
  for (let from = 0; ; from += 1000) {
    const { data, error } = await admin.from("deliverable_versions").select("master_bytes").eq("editor_id", editorId).range(from, from + 999);
    if (error) throw new Error(error.message);
    for (const r of data ?? []) total += Number(r.master_bytes ?? 0);
    if (!data || data.length < 1000) break;
  }
  for (const bucket of ["shop-files", "public-assets"]) total += await folderBytes(bucket, editorId);
  return total;
}

async function folderBytes(bucket: string, prefix: string): Promise<number> {
  const admin = createAdminClient();
  let sum = 0;
  const { data } = await admin.storage.from(bucket).list(prefix, { limit: 1000 });
  for (const f of data ?? []) {
    if (f.id) sum += Number((f.metadata as { size?: number } | null)?.size ?? 0);
    else sum += await folderBytes(bucket, `${prefix}/${f.name}`);
  }
  return sum;
}

export const GB = 1024 ** 3;

export function formatBytes(n: number) {
  if (n < 1024 ** 2) return `${Math.round(n / 1024)} KB`;
  if (n < GB) return `${(n / 1024 ** 2).toFixed(0)} MB`;
  return `${(n / GB).toFixed(n < 10 * GB ? 1 : 0)} GB`;
}

/** Throws a readable error when an upload of `incoming` bytes would exceed the plan. */
export async function assertWithinQuota(editorId: string, storageGb: number, incoming: number) {
  const used = await storageUsedBytes(editorId);
  const limit = storageGb * GB;
  if (used + incoming > limit) {
    throw new Error(`That would take you past your plan's ${storageGb} GB (using ${formatBytes(used)}). Upgrade your plan or delete old versions.`);
  }
  return { used, limit };
}

import "server-only";
import { createAdminClient } from "../db/admin";
import { payoutQrPrefix, portfolioSourcePrefix, storage } from "../storage";

/**
 * Storage used by an editor, counted from what they upload: master versions
 * (the bulk), portfolio video originals waiting to be converted, the UPI QR
 * image, shop files
 * and public assets (including portfolio video web copies) read from the
 * store's own listing. Watermarked previews are ours to regenerate, so they
 * don't count against the plan.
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
  const store = storage();
  const sizes = await Promise.all([
    store.prefixBytes("shop-files", editorId),
    store.prefixBytes("public-assets", editorId),
    store.prefixBytes("masters", portfolioSourcePrefix(editorId)),
    store.prefixBytes("masters", payoutQrPrefix(editorId)),
  ]);
  return total + sizes.reduce((a, b) => a + b, 0);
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

import "server-only";
import { createAdminClient } from "../db/admin";
import { platformGateway, razorpay } from "../payments/razorpay";

/**
 * Data rights for editors (privacy policy: "Creators can export or delete
 * their data at any time").
 */

const TENANT_TABLES = [
  "portfolio_projects",
  "testimonials",
  "contact_messages",
  "clients",
  "engagements",
  "retainer_cycles",
  "deliverables",
  "deliverable_versions",
  "comments",
  "invoices",
  "invoice_items",
  "products",
  "orders",
  "download_events",
  "audit_log",
] as const;

/** Everything we hold for one editor, as plain JSON (no secrets, no tokens). */
export async function exportEditorData(editorId: string) {
  const admin = createAdminClient();
  const { data: editor } = await admin.from("editors").select("*").eq("id", editorId).single();
  const { data: subscription } = await admin.from("editor_subscriptions").select("plan_key,status,trial_ends_at,current_period_end").eq("editor_id", editorId).maybeSingle();
  const out: Record<string, unknown> = { exported_at: new Date().toISOString(), editor, subscription };
  for (const t of TENANT_TABLES) {
    const rows: unknown[] = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await admin.from(t).select("*").eq("editor_id", editorId).range(from, from + 999);
      if (error) throw new Error(`${t}: ${error.message}`);
      rows.push(...(data ?? []));
      if (!data || data.length < 1000) break;
    }
    out[t] = rows;
  }
  // Strip values that are credentials rather than data.
  for (const o of (out.orders as Record<string, unknown>[]) ?? []) delete o.download_token_hash;
  return out;
}

async function removeFolder(bucket: string, prefix: string) {
  const admin = createAdminClient();
  const files: string[] = [];
  const walk = async (p: string) => {
    const { data } = await admin.storage.from(bucket).list(p, { limit: 1000 });
    for (const f of data ?? []) {
      if (f.id) files.push(`${p}/${f.name}`);
      else await walk(`${p}/${f.name}`);
    }
  };
  await walk(prefix);
  for (let i = 0; i < files.length; i += 100) await admin.storage.from(bucket).remove(files.slice(i, i + 100));
  return files.length;
}

/**
 * Permanently deletes an editor: stops their platform subscription, removes
 * every stored file, then deletes the auth user (the database cascades the
 * whole tenant from there).
 */
export async function deleteEditorAccount(editorId: string, ownerId: string) {
  const admin = createAdminClient();
  const { data: sub } = await admin.from("editor_subscriptions").select("razorpay_subscription_id").eq("editor_id", editorId).maybeSingle();
  const gw = platformGateway();
  if (sub?.razorpay_subscription_id && gw) {
    await razorpay.cancelSubscription(gw, sub.razorpay_subscription_id, false).catch((e) => console.error("[account.delete] cancel sub", e));
  }
  let files = 0;
  for (const bucket of ["masters", "previews", "public-assets", "shop-files"]) files += await removeFolder(bucket, editorId);
  const { error } = await admin.auth.admin.deleteUser(ownerId);
  if (error) throw new Error(error.message);
  return { files };
}

/**
 * Copies every file from Supabase Storage to the S3 store (Backblaze B2),
 * keeping the same paths, so every database row that points at a file keeps
 * working after the switch.
 *
 *   npm run storage:migrate                 # copy files (skips ones already copied)
 *   npm run storage:migrate -- --rewrite-urls   # also point stored image/video URLs at the new store
 *   npm run storage:migrate -- --dry-run    # only report what it would do
 *
 * Needs both the Supabase variables and the S3_* variables in .env.local.
 * Safe to run again: a file already in S3 with the same size is skipped.
 * Nothing is deleted from Supabase; remove the old files there by hand once
 * the site has run on the new store for a while.
 */
import { createClient } from "@supabase/supabase-js";
import { readStorageConfig, type S3Config } from "../backend/src/storage/config";
import { BUCKETS, isPublicMediaPath, type Bucket } from "../backend/src/storage/keys";
import { S3Driver } from "../backend/src/storage/s3";
import { SupabaseDriver } from "../backend/src/storage/supabase";

const dryRun = process.argv.includes("--dry-run");
const rewrite = process.argv.includes("--rewrite-urls");

const config = readStorageConfig({ ...process.env, STORAGE_DRIVER: "s3" }) as S3Config;
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!supabaseUrl || !serviceKey) throw new Error("Needs NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.");
const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

const db = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });
const from = new SupabaseDriver(() => db);
const to = new S3Driver(config, appUrl);

async function copyBucket(bucket: Bucket) {
  const files = await from.list(bucket, "");
  let copied = 0;
  let skipped = 0;
  let bytes = 0;
  for (const f of files) {
    const there = await to.head(bucket, f.path);
    if (there && there.size === f.size) {
      skipped++;
      continue;
    }
    if (dryRun) {
      console.log(`  would copy ${bucket}/${f.path} (${f.size} bytes)`);
      copied++;
      continue;
    }
    const { data, error } = await db.storage.from(bucket).download(f.path);
    if (error || !data) throw new Error(`download ${bucket}/${f.path}: ${error?.message}`);
    const body = new Uint8Array(await data.arrayBuffer());
    await to.put(bucket, f.path, body, data.type || "application/octet-stream");
    copied++;
    bytes += body.byteLength;
    if (copied % 25 === 0) console.log(`  ${bucket}: ${copied} copied so far`);
  }
  console.log(`${bucket}: ${files.length} files, ${copied} ${dryRun ? "to copy" : "copied"} (${(bytes / 1024 ** 2).toFixed(1)} MB), ${skipped} already there`);
}

/** Old Supabase public URL → the stable /api/media URL, when it's one of ours. */
function rewritten(url: string | null) {
  const prefix = `${supabaseUrl!.replace(/\/+$/, "")}/storage/v1/object/public/public-assets/`;
  if (!url || !url.startsWith(prefix)) return null;
  const path = decodeURIComponent(url.slice(prefix.length).split("?")[0]);
  return isPublicMediaPath(path) ? to.publicUrl(path) : null;
}

async function rewriteColumn(table: string, column: string) {
  let changed = 0;
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await db.from(table).select(`id,${column}`).not(column, "is", null).range(offset, offset + 999);
    if (error) throw new Error(`${table}.${column}: ${error.message}`);
    for (const row of (data ?? []) as unknown as Record<string, string | null>[]) {
      const next = rewritten(row[column]);
      if (!next) continue;
      changed++;
      if (dryRun) console.log(`  would set ${table}.${column} ${row.id} → ${next}`);
      else {
        const { error: e } = await db.from(table).update({ [column]: next }).eq("id", row.id!);
        if (e) throw new Error(`${table}.${column} ${row.id}: ${e.message}`);
      }
    }
    if (!data || data.length < 1000) break;
  }
  console.log(`${table}.${column}: ${changed} URL${changed === 1 ? "" : "s"} ${dryRun ? "to rewrite" : "rewritten"}`);
}

async function main() {
  console.log(`Copying Supabase Storage → ${config.endpoint} (bucket "${config.bucket}")${dryRun ? " [dry run]" : ""}`);
  for (const b of BUCKETS) await copyBucket(b);
  if (rewrite) {
    console.log("\nPointing stored URLs at the new store");
    await rewriteColumn("editors", "avatar_url");
    await rewriteColumn("portfolio_projects", "thumbnail_url");
    await rewriteColumn("portfolio_projects", "video_url");
    await rewriteColumn("products", "cover_url");
  } else {
    console.log("\nImage URLs still point at Supabase (they keep working while those files exist). Run with --rewrite-urls to switch them.");
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});

import type { SupabaseClient } from "@supabase/supabase-js";
import type { StorageDriver } from "./driver";
import type { Bucket } from "./keys";

/** Supabase Storage: the original store, kept so nothing changes until S3 is configured. */
export class SupabaseDriver implements StorageDriver {
  readonly kind = "supabase" as const;

  constructor(private readonly db: () => SupabaseClient) {}

  async signedGetUrl(bucket: Bucket, path: string | null, ttlSeconds: number, downloadName?: string) {
    if (!path) return null;
    const { data, error } = await this.db()
      .storage.from(bucket)
      .createSignedUrl(path, ttlSeconds, downloadName ? { download: downloadName } : undefined);
    if (error) {
      console.error("[storage.sign]", bucket, error.message);
      return null;
    }
    return data.signedUrl;
  }

  async put(bucket: Bucket, path: string, body: Uint8Array, contentType: string, cacheControl?: string) {
    const { error } = await this.db().storage.from(bucket).upload(path, body, { contentType, upsert: true, cacheControl });
    if (error) throw new Error(`upload ${bucket}/${path}: ${error.message}`);
  }

  async head(bucket: Bucket, path: string) {
    const i = path.lastIndexOf("/");
    const dir = i < 0 ? "" : path.slice(0, i);
    const name = path.slice(i + 1);
    const { data } = await this.db().storage.from(bucket).list(dir, { limit: 1, search: name });
    const f = (data ?? []).find((x) => x.name === name && x.id);
    return f ? { size: Number((f.metadata as { size?: number } | null)?.size ?? 0) } : null;
  }

  async list(bucket: Bucket, prefix: string) {
    return this.walk(bucket, prefix.replace(/\/+$/, ""));
  }

  async prefixBytes(bucket: Bucket, prefix: string) {
    let sum = 0;
    for (const f of await this.walk(bucket, prefix.replace(/\/+$/, ""))) sum += f.size;
    return sum;
  }

  async remove(bucket: Bucket, paths: string[]) {
    const list = paths.filter(Boolean);
    for (let i = 0; i < list.length; i += 100) await this.db().storage.from(bucket).remove(list.slice(i, i + 100));
  }

  async removePrefix(bucket: Bucket, prefix: string) {
    const files = await this.walk(bucket, prefix.replace(/\/+$/, ""));
    await this.remove(
      bucket,
      files.map((f) => f.path),
    );
    return files.length;
  }

  publicUrl(path: string) {
    return this.db().storage.from("public-assets").getPublicUrl(path).data.publicUrl;
  }

  private async walk(bucket: Bucket, dir: string): Promise<{ path: string; size: number }[]> {
    const out: { path: string; size: number }[] = [];
    for (let offset = 0; ; offset += 1000) {
      const { data } = await this.db().storage.from(bucket).list(dir, { limit: 1000, offset });
      for (const f of data ?? []) {
        const p = dir ? `${dir}/${f.name}` : f.name;
        if (f.id) out.push({ path: p, size: Number((f.metadata as { size?: number } | null)?.size ?? 0) });
        else out.push(...(await this.walk(bucket, p)));
      }
      if (!data || data.length < 1000) break;
    }
    return out;
  }
}

"use client";

/**
 * Resumable uploads (TUS 1.0) straight to Supabase Storage, authorised by a
 * one-shot signed upload token from /api/uploads/sign. Built for multi-GB
 * masters on flaky connections:
 *   - 6 MB chunks (Supabase's required chunk size),
 *   - each chunk retried with backoff; the server offset is re-read (HEAD)
 *     before retrying so nothing is sent twice,
 *   - the upload URL is remembered per file so a reload can resume it.
 */

const CHUNK = 6 * 1024 * 1024;
const RETRIES = [0, 1000, 3000, 7000, 15000];

export type ResumableTarget = { supabaseUrl: string; anonKey: string; bucket: string; path: string; token: string };

function b64(s: string) {
  return btoa(unescape(encodeURIComponent(s)));
}

function storeKey(file: File, path: string) {
  return `dailies:tus:${path}:${file.name}:${file.size}:${file.lastModified}`;
}

function safeStorage() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

async function currentOffset(url: string, t: ResumableTarget): Promise<number | null> {
  const res = await fetch(url, { method: "HEAD", headers: { "Tus-Resumable": "1.0.0", "x-signature": t.token, apikey: t.anonKey } });
  if (!res.ok) return null;
  const off = Number(res.headers.get("upload-offset"));
  return Number.isFinite(off) ? off : null;
}

async function create(file: File, t: ResumableTarget) {
  const meta = [
    `bucketName ${b64(t.bucket)}`,
    `objectName ${b64(t.path)}`,
    `contentType ${b64(file.type || "application/octet-stream")}`,
    `cacheControl ${b64("3600")}`,
  ].join(",");
  const res = await fetch(`${t.supabaseUrl}/storage/v1/upload/resumable/sign`, {
    method: "POST",
    headers: { "Tus-Resumable": "1.0.0", "Upload-Length": String(file.size), "Upload-Metadata": meta, "x-signature": t.token, apikey: t.anonKey },
  });
  const loc = res.headers.get("location");
  if (res.status !== 201 || !loc) throw new Error(`Couldn't start the upload (${res.status}). ${(await res.text()).slice(0, 160)}`);
  return loc;
}

export async function resumableUpload(file: File, t: ResumableTarget, onProgress?: (fraction: number) => void, signal?: AbortSignal) {
  const store = safeStorage();
  const key = storeKey(file, t.path);
  let url = store?.getItem(key) ?? null;
  let offset = 0;
  if (url) {
    const off = await currentOffset(url, t).catch(() => null);
    if (off === null) url = null;
    else offset = off;
  }
  if (!url) {
    url = await create(file, t);
    store?.setItem(key, url);
  }
  onProgress?.(offset / file.size);

  while (offset < file.size) {
    if (signal?.aborted) throw new Error("Upload cancelled.");
    const chunk = file.slice(offset, Math.min(offset + CHUNK, file.size));
    let sent = false;
    for (let attempt = 0; attempt < RETRIES.length && !sent; attempt++) {
      if (RETRIES[attempt]) await new Promise((r) => setTimeout(r, RETRIES[attempt]));
      try {
        const res = await fetch(url, {
          method: "PATCH",
          headers: { "Tus-Resumable": "1.0.0", "Upload-Offset": String(offset), "Content-Type": "application/offset+octet-stream", "x-signature": t.token, apikey: t.anonKey },
          body: chunk,
          signal,
        });
        if (res.status === 204) {
          offset = Number(res.headers.get("upload-offset")) || offset + chunk.size;
          sent = true;
        } else if (res.status === 409) {
          // Offset mismatch: ask the server where it actually is.
          const off = await currentOffset(url, t);
          if (off !== null) {
            offset = off;
            sent = true;
          }
        } else if (res.status >= 400 && res.status < 500 && res.status !== 408 && res.status !== 429) {
          throw new Error(`Upload rejected (${res.status}). ${(await res.text()).slice(0, 160)}`);
        }
      } catch (e) {
        if (signal?.aborted) throw new Error("Upload cancelled.");
        if (e instanceof Error && e.message.startsWith("Upload rejected")) throw e;
        const off = await currentOffset(url, t).catch(() => null);
        if (off !== null && off > offset) {
          offset = off;
          sent = true;
        }
      }
    }
    if (!sent) throw new Error("The connection kept dropping. Your progress is saved: choose the same file again to resume.");
    onProgress?.(offset / file.size);
  }
  store?.removeItem(key);
}

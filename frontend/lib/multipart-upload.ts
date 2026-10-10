"use client";

/**
 * Browser side of S3 uploads (Backblaze B2). See backend/src/storage/uploads.ts.
 *
 *   single:    one PUT to a presigned link.
 *   multipart: the file goes up in parts (16 MB or more), three at a time.
 *              Each part is retried with backoff, a part whose link expired
 *              gets a fresh one, and an interrupted upload resumes: the
 *              server says which parts already arrived and only the rest
 *              are sent. The server then checks every part and completes.
 */

const RETRIES = [0, 1000, 3000, 7000, 15000];
const LANES = 3;
const BATCH = 24;

export class UploadRestart extends Error {}

type PartUrl = { n: number; url: string; at: number };
const URL_LIFE = 50 * 60 * 1000; // links are signed for an hour

async function api<T>(body: Record<string, unknown>): Promise<T> {
  const res = await fetch("/api/uploads/multipart", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const json = await res.json().catch(() => ({}));
  if (res.status === 410 || json.restart) throw new UploadRestart(json.error ?? "Upload expired.");
  if (!res.ok) throw Object.assign(new Error(json.error ?? `Upload failed (${res.status}).`), { status: res.status });
  return json as T;
}

/** PUT with upload progress (fetch can't report it). Resolves on 2xx, rejects with the status otherwise. */
function put(url: string, body: Blob, headers: Record<string, string>, onLoaded: (n: number) => void, signal?: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    if (signal?.aborted) return reject(new Error("Upload cancelled."));
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    for (const [k, v] of Object.entries(headers)) xhr.setRequestHeader(k, v);
    xhr.upload.onprogress = (e) => onLoaded(e.loaded);
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(Object.assign(new Error(`Storage answered ${xhr.status}.`), { status: xhr.status })));
    xhr.onerror = () => reject(Object.assign(new Error("Network error."), { status: 0 }));
    xhr.onabort = () => reject(new Error("Upload cancelled."));
    signal?.addEventListener("abort", () => xhr.abort(), { once: true });
    xhr.send(body);
  });
}

async function withRetries<T>(fn: (attempt: number) => Promise<T>, signal?: AbortSignal) {
  let last: unknown;
  for (let attempt = 0; attempt < RETRIES.length; attempt++) {
    if (RETRIES[attempt]) await new Promise((r) => setTimeout(r, RETRIES[attempt]));
    // Checked after the backoff too: a cancel during the wait must not send again.
    if (signal?.aborted) throw new Error("Upload cancelled.");
    try {
      return await fn(attempt);
    } catch (e) {
      last = e;
      if (e instanceof UploadRestart) throw e;
      const status = (e as { status?: number }).status ?? 0;
      // 4xx other than an expired link (403) or a timeout won't get better by retrying.
      if (status >= 400 && status < 500 && status !== 403 && status !== 408 && status !== 429) throw e;
    }
  }
  throw last instanceof Error ? last : new Error("Upload failed.");
}

export async function singleUpload(file: File, target: { url: string; headers: Record<string, string> }, onProgress?: (f: number) => void, signal?: AbortSignal) {
  await withRetries(() => put(target.url, file, target.headers, (n) => onProgress?.(n / file.size), signal), signal);
  onProgress?.(1);
}

export async function multipartUpload(
  file: File,
  plan: { ticket: string; partSize: number; partCount: number },
  onProgress?: (fraction: number) => void,
  signal?: AbortSignal,
) {
  const { ticket, partSize, partCount } = plan;
  const length = (n: number) => (n < partCount ? partSize : file.size - partSize * (partCount - 1));

  const { done } = await api<{ done: number[] }>({ action: "status", ticket });
  const finished = new Set(done);
  let base = [...finished].reduce((a, n) => a + length(n), 0);
  const inflight = new Map<number, number>();
  const report = () => onProgress?.(Math.min(0.999, (base + [...inflight.values()].reduce((a, b) => a + b, 0)) / file.size));
  report();

  const urls = new Map<number, PartUrl>();
  async function urlFor(n: number, fresh = false) {
    const hit = urls.get(n);
    if (hit && !fresh && Date.now() - hit.at < URL_LIFE) return hit.url;
    // Fetch this part and the next few waiting ones in one round trip.
    const want = [n, ...queue.filter((m) => m !== n && !urls.has(m)).slice(0, BATCH - 1)];
    const { urls: got } = await api<{ urls: { n: number; url: string }[] }>({ action: "parts", ticket, parts: want });
    for (const u of got) urls.set(u.n, { ...u, at: Date.now() });
    return urls.get(n)!.url;
  }

  const queue = Array.from({ length: partCount }, (_, i) => i + 1).filter((n) => !finished.has(n));
  async function lane() {
    while (queue.length) {
      if (signal?.aborted) throw new Error("Upload cancelled.");
      const n = queue.shift()!;
      const start = (n - 1) * partSize;
      const blob = file.slice(start, start + length(n));
      await withRetries(async (attempt) => {
        inflight.set(n, 0);
        try {
          const url = await urlFor(n, attempt > 0);
          await put(url, blob, {}, (loaded) => {
            inflight.set(n, loaded);
            report();
          }, signal);
        } catch (e) {
          // A failed attempt's bytes don't count; the bar steps back until the retry catches up.
          inflight.set(n, 0);
          report();
          throw e;
        }
      }, signal);
      inflight.delete(n);
      base += length(n);
      report();
    }
  }
  await Promise.all(Array.from({ length: Math.min(LANES, queue.length) }, lane));

  const r = await withRetries(() => api<{ path: string; size: number }>({ action: "complete", ticket }), signal);
  onProgress?.(1);
  return r;
}

export async function abortMultipart(ticket: string) {
  await api({ action: "abort", ticket }).catch(() => undefined);
}

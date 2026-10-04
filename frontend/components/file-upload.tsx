"use client";

import { useRef, useState } from "react";
import { createClient } from "@/lib/supabase-browser";
import { resumableUpload } from "@/lib/resumable-upload";

type Purpose = "avatar" | "thumbnail" | "cover" | "shop-file" | "master" | "work-video";
export type Uploaded = { path: string; publicUrl: string | null; size: number; name: string };

type Signed = { bucket: string; path: string; token: string; publicUrl: string | null; at: number };
const RESUMABLE: Purpose[] = ["master", "shop-file"];
const TOKEN_TTL = 90 * 60 * 1000; // signed upload tokens last 2h; stay well inside

function remembered(key: string): Signed | null {
  try {
    const v = JSON.parse(window.localStorage.getItem(key) ?? "null") as Signed | null;
    return v && Date.now() - v.at < TOKEN_TTL ? v : null;
  } catch {
    return null;
  }
}

export async function uploadFile(file: File, purpose: Purpose, deliverableId?: string, onProgress?: (p: number) => void): Promise<Uploaded> {
  // Re-use the same signed target for the same file so an interrupted large
  // upload resumes instead of starting over.
  const memoKey = `dailies:sign:${purpose}:${deliverableId ?? ""}:${file.name}:${file.size}:${file.lastModified}`;
  let json: Signed | null = RESUMABLE.includes(purpose) ? remembered(memoKey) : null;
  if (!json) {
    const res = await fetch("/api/uploads/sign", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ purpose, filename: file.name, contentType: file.type || "application/octet-stream", size: file.size, deliverableId }),
    });
    const body = await res.json();
    if (!res.ok) throw new Error(body.error ?? "Upload failed.");
    json = { ...body, at: Date.now() } as Signed;
    try {
      if (RESUMABLE.includes(purpose)) window.localStorage.setItem(memoKey, JSON.stringify(json));
    } catch {}
  }
  onProgress?.(0.01);
  if (RESUMABLE.includes(purpose)) {
    await resumableUpload(
      file,
      { supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL!, anonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, bucket: json.bucket, path: json.path, token: json.token },
      onProgress,
    );
    try {
      window.localStorage.removeItem(memoKey);
    } catch {}
    return { path: json.path, publicUrl: json.publicUrl, size: file.size, name: file.name };
  }
  const supabase = createClient();
  const { error } = await supabase.storage.from(json.bucket).uploadToSignedUrl(json.path, json.token, file, {
    contentType: file.type || "application/octet-stream",
  });
  if (error) throw new Error(error.message);
  onProgress?.(1);
  return { path: json.path, publicUrl: json.publicUrl, size: file.size, name: file.name };
}

/** Uploads an image/file and writes its public URL (or storage path) into a hidden input. */
export function FileUpload({ purpose, name, defaultValue, accept, usePath = false, label = "Upload" }: { purpose: Purpose; name: string; defaultValue?: string | null; accept?: string; usePath?: boolean; label?: string }) {
  const [value, setValue] = useState(defaultValue ?? "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const isImage = !usePath && /\.(png|jpe?g|webp|gif)(\?|$)/i.test(value);
  return (
    <div className="flex flex-wrap items-center gap-3">
      <input type="hidden" name={name} value={value} />
      {isImage && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={value} alt="" className="h-14 w-14 rounded-[8px] border border-hairline object-cover" />
      )}
      {!isImage && value && <span className="max-w-[240px] truncate font-mono text-[12px] text-body">{value.split("/").pop()}</span>}
      <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => input.current?.click()}>
        {busy ? "Uploading…" : value ? "Replace" : label}
      </button>
      {value && (
        <button type="button" className="text-[13px] text-body hover:text-ink" onClick={() => setValue("")}>
          Remove
        </button>
      )}
      <input
        ref={input}
        type="file"
        accept={accept}
        className="hidden"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          setBusy(true);
          setErr(null);
          try {
            const up = await uploadFile(f, purpose);
            setValue(usePath ? up.path : (up.publicUrl ?? up.path));
          } catch (x) {
            setErr((x as Error).message);
          } finally {
            setBusy(false);
            e.target.value = "";
          }
        }}
      />
      {err && <p className="w-full text-[13px] text-error-ink">{err}</p>}
    </div>
  );
}

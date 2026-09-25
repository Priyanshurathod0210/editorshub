"use client";

import { useRef, useState } from "react";
import { createClient } from "@/lib/supabase/browser";

type Purpose = "avatar" | "thumbnail" | "cover" | "shop-file" | "master" | "work-video";
export type Uploaded = { path: string; publicUrl: string | null; size: number; name: string };

export async function uploadFile(file: File, purpose: Purpose, deliverableId?: string, onProgress?: (p: number) => void): Promise<Uploaded> {
  const res = await fetch("/api/uploads/sign", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ purpose, filename: file.name, contentType: file.type || "application/octet-stream", size: file.size, deliverableId }),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error ?? "Upload failed.");
  onProgress?.(0.05);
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

"use client";

import { useRef, useState } from "react";
import { createClient } from "@/lib/supabase-browser";
import { resumableUpload } from "@/lib/resumable-upload";
import { Icon } from "@/components/icons/icon";
import "@/app/dashboard/site/site.css";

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

function baseName(value: string) {
  const last = value.split("?")[0].split("/").pop() || value;
  try {
    return decodeURIComponent(last);
  } catch {
    return last;
  }
}

/**
 * Uploads an image or file and writes its public URL (or storage path) into a
 * hidden input. A small drop zone: drop a file on it or choose one; shows the
 * image, or the file's name, and progress while it uploads.
 */
export function FileUpload({ purpose, name, defaultValue, accept, usePath = false, label = "Upload" }: { purpose: Purpose; name: string; defaultValue?: string | null; accept?: string; usePath?: boolean; label?: string }) {
  const [value, setValue] = useState(defaultValue ?? "");
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);
  const [progress, setProgress] = useState(0);
  const [err, setErr] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const isImage = !usePath && /\.(png|jpe?g|webp|gif)(\?|$)/i.test(value);
  const fileName = value ? baseName(value) : "";

  async function take(f: File) {
    setBusy(true);
    setErr(null);
    setProgress(0);
    try {
      const up = await uploadFile(f, purpose, undefined, setProgress);
      setValue(usePath ? up.path : (up.publicUrl ?? up.path));
    } catch (x) {
      setErr((x as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <div
        className={`st-file ${over ? "is-over" : ""}`}
        onDragOver={(e) => {
          e.preventDefault();
          if (!busy) setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          const f = e.dataTransfer.files?.[0];
          if (f && !busy) void take(f);
        }}
      >
        <input type="hidden" name={name} value={value} />
        <span className="st-file-thumb" aria-hidden="true">
          {isImage ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={value} alt="" />
          ) : (
            <Icon name={value ? "check" : "upload"} size={18} />
          )}
        </span>
        <span className="st-file-t">
          <span className={`st-file-n ${value ? "" : "is-empty"}`}>{busy ? "Uploading…" : value ? fileName : "No file yet"}</span>
          <span className="st-file-s tabular">{busy ? `${Math.round(progress * 100)}%` : value ? (isImage ? "Image" : "Uploaded") : "Drop a file here, or choose one"}</span>
          {busy && (
            <span className="meter" role="progressbar" aria-label="Upload progress" aria-valuenow={Math.round(progress * 100)} aria-valuemin={0} aria-valuemax={100}>
              <i style={{ ["--k" as string]: Math.max(0.02, progress) }} />
            </span>
          )}
        </span>
        <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => input.current?.click()}>
          {value ? "Replace" : label}
        </button>
        {value && !busy && (
          <button type="button" className="st-file-x" onClick={() => setValue("")} aria-label="Remove file" title="Remove">
            <Icon name="close" size={15} />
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
            await take(f);
            e.target.value = "";
          }}
        />
      </div>
      {err && (
        <p role="alert" className="note note-error st-file-err">
          {err}
        </p>
      )}
    </div>
  );
}

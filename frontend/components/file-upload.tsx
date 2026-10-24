"use client";

import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase-browser";
import { resumableUpload } from "@/lib/resumable-upload";
import { multipartUpload, singleUpload, UploadRestart } from "@/lib/multipart-upload";
import { Icon } from "@/components/icons/icon";
import "@/app/dashboard/site/site.css";

export type Purpose = "avatar" | "thumbnail" | "cover" | "site-image" | "site-video" | "site-file" | "shop-file" | "master" | "work-video" | "payout-qr";
export type Uploaded = { path: string; publicUrl: string | null; size: number; name: string };

/** What /api/uploads/sign hands back (see backend/src/storage/driver.ts UploadPlan). */
type Signed = (
  | { driver: "supabase"; bucket: string; path: string; token: string }
  | { driver: "s3"; mode: "single"; path: string; url: string; headers: Record<string, string> }
  | { driver: "s3"; mode: "multipart"; path: string; ticket: string; partSize: number; partCount: number }
) & { publicUrl: string | null; at: number };

const RESUMABLE: Purpose[] = ["master", "shop-file", "work-video"];

/** How long a remembered upload target stays usable for resuming. */
function lifetime(s: Signed) {
  if (s.driver === "s3" && s.mode === "multipart") return 6 * 24 * 60 * 60 * 1000; // tickets last 7 days
  return 50 * 60 * 1000; // signed links last an hour or two; stay well inside
}

function store() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function remembered(key: string): Signed | null {
  try {
    const v = JSON.parse(store()?.getItem(key) ?? "null") as Signed | null;
    return v && Date.now() - v.at < lifetime(v) ? v : null;
  } catch {
    return null;
  }
}

async function sign(file: File, purpose: Purpose, deliverableId?: string): Promise<Signed> {
  const res = await fetch("/api/uploads/sign", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ purpose, filename: file.name, contentType: file.type || "application/octet-stream", size: file.size, deliverableId }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error ?? "Upload failed.");
  return { ...body, at: Date.now() } as Signed;
}

export async function uploadFile(file: File, purpose: Purpose, deliverableId?: string, onProgress?: (p: number) => void): Promise<Uploaded> {
  // Re-use the same target for the same file so an interrupted large upload
  // resumes instead of starting over.
  const memoKey = `dailie:sign:${purpose}:${deliverableId ?? ""}:${file.name}:${file.size}:${file.lastModified}`;
  const resumable = RESUMABLE.includes(purpose);
  let json = resumable ? remembered(memoKey) : null;
  for (let round = 0; ; round++) {
    if (!json) {
      json = await sign(file, purpose, deliverableId);
      try {
        if (resumable) store()?.setItem(memoKey, JSON.stringify(json));
      } catch {}
    }
    onProgress?.(0.01);
    try {
      await send(file, json, resumable, onProgress);
      break;
    } catch (e) {
      // The remembered upload was finished, cancelled or cleaned up: start fresh once.
      if (e instanceof UploadRestart && round === 0) {
        store()?.removeItem(memoKey);
        json = null;
        continue;
      }
      throw e;
    }
  }
  try {
    store()?.removeItem(memoKey);
  } catch {}
  onProgress?.(1);
  return { path: json.path, publicUrl: json.publicUrl, size: file.size, name: file.name };
}

async function send(file: File, json: Signed, resumable: boolean, onProgress?: (p: number) => void) {
  if (json.driver === "s3") {
    if (json.mode === "single") return singleUpload(file, json, onProgress);
    return void (await multipartUpload(file, json, onProgress));
  }
  if (resumable) {
    return resumableUpload(
      file,
      { supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL!, anonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, bucket: json.bucket, path: json.path, token: json.token },
      onProgress,
    );
  }
  const supabase = createClient();
  const { error } = await supabase.storage.from(json.bucket).uploadToSignedUrl(json.path, json.token, file, {
    contentType: file.type || "application/octet-stream",
  });
  if (error) throw new Error(error.message);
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
export function FileUpload({
  purpose,
  name,
  defaultValue,
  accept,
  usePath = false,
  label = "Upload",
  emptyHint = "Drop a file here, or choose one",
  onChange,
}: {
  purpose: Purpose;
  name?: string;
  defaultValue?: string | null;
  accept?: string;
  usePath?: boolean;
  label?: string;
  emptyHint?: string;
  /** For a form that keeps its own state: called with the new value after an upload or removal. */
  onChange?: (value: string) => void;
}) {
  const [value, set] = useState(defaultValue ?? "");
  const setValue = (v: string) => {
    set(v);
    onChange?.(v);
  };
  // The chosen file's own name; the stored path is a random id.
  const [picked, setPicked] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);
  const [progress, setProgress] = useState(0);
  const [err, setErr] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const hidden = useRef<HTMLInputElement>(null);
  const guard = useRef<HTMLInputElement>(null);
  const isImage = !usePath && /\.(png|jpe?g|webp|gif)(\?|$)/i.test(value);
  const fileName = value ? (picked ?? baseName(value)) : "";

  // A form that resets after saving (e.g. "Add a project") starts this field over too,
  // so the next project never re-sends the previous upload.
  useEffect(() => {
    const form = hidden.current?.form;
    if (!form) return;
    const reset = () => {
      set(defaultValue ?? "");
      setPicked(null);
      setErr(null);
    };
    form.addEventListener("reset", reset);
    return () => form.removeEventListener("reset", reset);
  }, [defaultValue]);

  // While a file is uploading, the form can't be submitted without it.
  useEffect(() => {
    guard.current?.setCustomValidity(busy ? "Wait for the upload to finish." : "");
  }, [busy]);

  async function take(f: File) {
    setBusy(true);
    setErr(null);
    setProgress(0);
    try {
      const up = await uploadFile(f, purpose, undefined, setProgress);
      setValue(usePath ? up.path : (up.publicUrl ?? up.path));
      setPicked(f.name);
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
        <input ref={hidden} type="hidden" name={name} value={value} />
        {busy && <input ref={guard} className="sr-only" tabIndex={-1} aria-hidden="true" required value="" onChange={() => undefined} />}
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
          <span className="st-file-s tabular">{busy ? `${Math.round(progress * 100)}%` : value ? (isImage ? "Image" : "Uploaded") : emptyHint}</span>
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
          <button
            type="button"
            className="st-file-x"
            onClick={() => {
              setValue("");
              setPicked(null);
            }}
            aria-label="Remove file"
            title="Remove"
          >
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

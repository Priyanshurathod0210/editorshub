"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { uploadFile } from "@/components/file-upload";
import type { ActionResult } from "@/components/action-form";
import { DepthIcon } from "@/components/icons/depth-icon";
import { Icon } from "@/components/icons/icon";

export function VersionUpload({ deliverableId, register, nextVersion }: { deliverableId: string; register: (id: string, path: string, bytes: number, notes: string | null) => Promise<ActionResult>; nextVersion: number }) {
  const input = useRef<HTMLInputElement>(null);
  const notes = useRef<HTMLTextAreaElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [msg, setMsg] = useState<ActionResult>(null);
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);
  const [progress, setProgress] = useState(0);
  const [, start] = useTransition();
  const router = useRouter();

  async function go() {
    if (!file) return;
    setBusy(true);
    setMsg(null);
    try {
      setProgress(0);
      const up = await uploadFile(file, "master", deliverableId, setProgress);
      const r = await register(deliverableId, up.path, up.size, notes.current?.value || null);
      setMsg(r);
      if (r?.ok) {
        setFile(null);
        if (notes.current) notes.current.value = "";
        start(() => router.refresh());
      }
    } catch (e) {
      setMsg({ error: (e as Error).message });
    } finally {
      setBusy(false);
    }
  }

  const pct = Math.round(progress * 100);

  return (
    <section className="card cl-up" aria-labelledby="cl-up-h">
      <div className="cl-up-h">
        <h2 id="cl-up-h">Upload a new version</h2>
        <span>v{nextVersion}</span>
      </div>
      <label
        className={`cl-drop ${over ? "is-over" : ""} ${busy ? "is-busy" : ""}`}
        onDragOver={(e) => {
          e.preventDefault();
          if (!busy) setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          const f = e.dataTransfer.files?.[0];
          if (f && !busy) setFile(f);
        }}
      >
        <DepthIcon name="upload" size={22} plate />
        <span className="cl-drop-t">{file ? "Choose a different file" : "Drop your export here, or choose a file"}</span>
        <span className="cl-drop-b">Full quality. Big files upload in chunks and resume if your connection drops. Your client only ever sees a watermarked 1080p preview until it unlocks.</span>
        <input ref={input} type="file" accept="video/*,.mov,.mxf" className="sr-only" disabled={busy} onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
      </label>
      {file && (
        <div className="cl-file">
          <Icon name="work" size={18} className="flex-none text-body" />
          <span className="cl-file-t">
            <span className="cl-file-n">{file.name}</span>
            <span className="cl-file-s tabular">
              {(file.size / 1e6).toFixed(1)} MB{busy && ` · ${pct}% uploaded`}
            </span>
            {busy && (
              <div className="meter" role="progressbar" aria-label="Upload progress" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
                <i style={{ ["--k" as string]: Math.max(0.02, progress) }} />
              </div>
            )}
          </span>
        </div>
      )}
      <label className="label mt-4" htmlFor="version-notes">
        What changed <span className="font-normal text-muted">(optional)</span>
      </label>
      <textarea id="version-notes" ref={notes} rows={2} placeholder="Tightened the open, new VO take" className="input" />
      <button type="button" className="btn btn-primary mt-4" disabled={!file || busy} onClick={go}>
        <Icon name="upload" size={15} />
        {busy ? `Uploading… ${pct}%` : `Upload v${nextVersion}`}
      </button>
      {msg?.error && (
        <p role="alert" className="note note-error mt-3">
          {msg.error}
        </p>
      )}
      {msg?.ok && (
        <p role="status" className="note note-success mt-3">
          {msg.ok}
        </p>
      )}
    </section>
  );
}

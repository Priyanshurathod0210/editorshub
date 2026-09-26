"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { uploadFile } from "@/components/file-upload";
import type { ActionResult } from "@/components/action-form";

export function VersionUpload({ deliverableId, register, nextVersion }: { deliverableId: string; register: (id: string, path: string, bytes: number, notes: string | null) => Promise<ActionResult>; nextVersion: number }) {
  const input = useRef<HTMLInputElement>(null);
  const notes = useRef<HTMLTextAreaElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [msg, setMsg] = useState<ActionResult>(null);
  const [busy, setBusy] = useState(false);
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

  return (
    <div
      className="rounded-[12px] border border-dashed border-hairline-strong p-5"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        const f = e.dataTransfer.files?.[0];
        if (f) setFile(f);
      }}
    >
      <p className="text-[14px] font-semibold">Upload v{nextVersion}</p>
      <p className="mt-1 text-[13px] text-body">Drop your full-quality export. Big files upload in chunks and resume if your connection drops. The client only ever sees a watermarked 720p preview until it unlocks.</p>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => input.current?.click()} disabled={busy}>
          {file ? "Change file" : "Choose file"}
        </button>
        {file && (
          <span className="font-mono text-[12px] text-body">
            {file.name} · {(file.size / 1e6).toFixed(1)} MB
          </span>
        )}
        <input ref={input} type="file" accept="video/*,.mov,.mxf" className="hidden" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
      </div>
      <textarea ref={notes} rows={2} placeholder="What changed in this version? (optional)" className="input mt-3 text-[14px]" />
      <button type="button" className="btn btn-primary mt-3" disabled={!file || busy} onClick={go}>
        {busy ? `Uploading… ${Math.round(progress * 100)}%` : `Upload v${nextVersion}`}
      </button>
      {busy && (
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-surface-strong" role="progressbar" aria-valuenow={Math.round(progress * 100)} aria-valuemin={0} aria-valuemax={100}>
          <div className="h-full bg-ink transition-[width]" style={{ width: `${Math.max(2, progress * 100)}%` }} />
        </div>
      )}
      {msg?.error && <p className="mt-2 text-[13px] text-error-ink">{msg.error}</p>}
      {msg?.ok && <p className="mt-2 text-[13px] text-success">{msg.ok}</p>}
    </div>
  );
}

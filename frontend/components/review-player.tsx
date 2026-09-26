"use client";

import { useActionState, useMemo, useRef, useState } from "react";
import type { Comment } from "@backend/db/types";
import type { ActionResult } from "@/components/action-form";

type Props = {
  src: string | null;
  poster: string | null;
  duration: number | null;
  comments: Comment[];
  canComment: boolean;
  viewer: "client" | "editor";
  onComment: (prev: ActionResult, fd: FormData) => Promise<ActionResult>;
  onResolve?: (commentId: string, resolved: boolean) => Promise<void>;
  processing?: string;
};

function tc(sec: number) {
  const s = Math.max(0, sec);
  const m = Math.floor(s / 60);
  const r = Math.floor(s % 60);
  const f = Math.floor((s % 1) * 24);
  return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}:${String(f).padStart(2, "0")}`;
}

/**
 * Frame-accurate-ish review: comments pin to the playhead, markers sit on
 * the scrub bar, clicking a note seeks to it. The preview itself is a
 * burned-in watermarked render; the download block here is a courtesy,
 * not the protection.
 */
export function ReviewPlayer({ src, poster, duration, comments, canComment, viewer, onComment, onResolve, processing }: Props) {
  const video = useRef<HTMLVideoElement>(null);
  const [t, setT] = useState(0);
  const [dur, setDur] = useState(duration ?? 0);
  const [pin, setPin] = useState(true);
  const [pinnedAt, setPinnedAt] = useState<number | null>(null);
  const [state, action, pending] = useActionState(async (p: ActionResult, fd: FormData) => {
    const r = await onComment(p, fd);
    if (r?.ok) formRef.current?.reset();
    return r;
  }, null);
  const formRef = useRef<HTMLFormElement>(null);
  const top = useMemo(() => comments.filter((c) => !c.parent_id).sort((a, b) => (a.timestamp_seconds ?? 1e9) - (b.timestamp_seconds ?? 1e9)), [comments]);
  const replies = useMemo(() => {
    const m = new Map<string, Comment[]>();
    for (const c of comments) if (c.parent_id) m.set(c.parent_id, [...(m.get(c.parent_id) ?? []), c]);
    return m;
  }, [comments]);

  const seek = (s: number) => {
    if (!video.current) return;
    video.current.currentTime = s;
    video.current.pause();
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
      <div>
        <div className="relative overflow-hidden rounded-[12px] bg-black">
          {src ? (
            <video
              ref={video}
              src={src}
              poster={poster ?? undefined}
              controls
              playsInline
              preload="metadata"
              controlsList="nodownload noremoteplayback"
              disablePictureInPicture
              onContextMenu={(e) => e.preventDefault()}
              onTimeUpdate={(e) => setT(e.currentTarget.currentTime)}
              onLoadedMetadata={(e) => setDur(e.currentTarget.duration || duration || 0)}
              className="aspect-video w-full"
            />
          ) : (
            <div className="grid aspect-video place-items-center text-center text-[14px] text-on-dark-soft">
              <div>
                <div className="mx-auto mb-3 h-6 w-6 animate-spin rounded-full border-2 border-white/20 border-t-white" />
                {processing ?? "Preparing preview…"}
              </div>
            </div>
          )}
        </div>
        {/* Marker rail */}
        <div className="relative mt-3 h-6 rounded-[6px] bg-surface-strong" aria-label="Comment markers">
          {dur > 0 && <div className="absolute inset-y-0 left-0 rounded-[6px] bg-hairline-strong" style={{ width: `${(t / dur) * 100}%` }} />}
          {dur > 0 &&
            top
              .filter((c) => c.timestamp_seconds != null)
              .map((c) => (
                <button
                  key={c.id}
                  type="button"
                  title={`${tc(c.timestamp_seconds!)} ${c.body.slice(0, 60)}`}
                  onClick={() => seek(c.timestamp_seconds!)}
                  className={`absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white ${c.resolved ? "bg-muted" : c.author_type === "client" ? "bg-preview" : "bg-ink"}`}
                  style={{ left: `${(c.timestamp_seconds! / dur) * 100}%` }}
                />
              ))}
        </div>
        <p className="mt-2 font-mono text-[12px] text-body">
          {tc(t)} / {tc(dur)}
        </p>
      </div>

      <aside className="card flex max-h-[640px] flex-col">
        <div className="border-b border-hairline px-4 py-3">
          <p className="text-[14px] font-semibold">Notes ({top.length})</p>
        </div>
        <ul className="flex-1 space-y-1 overflow-y-auto p-2">
          {top.length === 0 && <li className="p-3 text-[13px] text-body">No notes yet. Pause on a frame and write what you&apos;d change.</li>}
          {top.map((c) => (
            <li key={c.id} className={`rounded-[8px] p-3 ${c.resolved ? "opacity-50" : ""} hover:bg-canvas-soft`}>
              <div className="flex items-center justify-between gap-2">
                <p className="text-[13px] font-semibold">
                  {c.author_name}
                  <span className="ml-1 font-normal text-body">{c.author_type === "editor" ? "· editor" : ""}</span>
                </p>
                {c.timestamp_seconds != null && (
                  <button type="button" onClick={() => seek(c.timestamp_seconds!)} className="rounded-[4px] bg-surface-strong px-1.5 py-0.5 font-mono text-[11px] hover:bg-hairline-strong">
                    {tc(c.timestamp_seconds)}
                  </button>
                )}
              </div>
              <p className="mt-1 whitespace-pre-wrap text-[14px] text-ink">{c.body}</p>
              {(replies.get(c.id) ?? []).map((r) => (
                <div key={r.id} className="mt-2 border-l-2 border-hairline-strong pl-3">
                  <p className="text-[12px] font-semibold">{r.author_name}</p>
                  <p className="whitespace-pre-wrap text-[13px]">{r.body}</p>
                </div>
              ))}
              {viewer === "editor" && onResolve && (
                <button type="button" onClick={() => onResolve(c.id, !c.resolved)} className="mt-2 text-[12px] text-body hover:text-ink">
                  {c.resolved ? "Reopen" : "Mark done"}
                </button>
              )}
            </li>
          ))}
        </ul>
        {canComment && (
          <form
            ref={formRef}
            action={(fd) => {
              if (pin) fd.set("timestamp_seconds", String(pinnedAt ?? video.current?.currentTime ?? 0));
              setPinnedAt(null);
              return action(fd);
            }}
            className="border-t border-hairline p-3"
          >
            <textarea
              name="body"
              required
              maxLength={4000}
              rows={3}
              placeholder={viewer === "client" ? "What should change here?" : "Reply or add a note"}
              className="input text-[14px]"
              onFocus={() => {
                video.current?.pause();
                setPinnedAt(video.current?.currentTime ?? 0);
              }}
            />
            <div className="mt-2 flex items-center justify-between">
              <label className="flex items-center gap-2 text-[12px] text-body">
                <input type="checkbox" checked={pin} onChange={(e) => setPin(e.target.checked)} className="accent-black" />
                at <span className="font-mono">{tc(pinnedAt ?? t)}</span>
              </label>
              <button className="btn btn-primary btn-sm" disabled={pending}>
                {pending ? "Sending…" : "Add note"}
              </button>
            </div>
            {state?.error && <p className="mt-2 text-[12px] text-error-ink">{state.error}</p>}
          </form>
        )}
      </aside>
    </div>
  );
}

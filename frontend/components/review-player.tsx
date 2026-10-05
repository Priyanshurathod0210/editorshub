"use client";

import { useActionState, useMemo, useRef, useState } from "react";
import type { Comment } from "@backend/db/types";
import type { ActionResult } from "@/components/action-form";
import { Monogram } from "@/components/ui";
import { Icon } from "@/components/icons/icon";
import "@/app/c/[token]/portal.css";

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

  const pct = (sec: number) => `${Math.min(100, Math.max(0, (sec / dur) * 100))}%`;

  return (
    <div className="pt-player">
      <div>
        <div className="pt-well">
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
            />
          ) : (
            <div className="pt-wait" role="status">
              <div>
                <div className="pt-spin" aria-hidden="true" />
                {processing ?? "Preparing preview…"}
              </div>
            </div>
          )}
        </div>
        {/* Notes on the timeline: client notes solid, editor notes hollow, done ones small and grey. */}
        <div className="pt-rail" role="group" aria-label="Notes on the timeline">
          {dur > 0 && <div className="pt-done" style={{ width: pct(t) }} />}
          {dur > 0 && <div className="pt-head" style={{ left: pct(t) }} />}
          {dur > 0 &&
            top
              .filter((c) => c.timestamp_seconds != null)
              .map((c) => (
                <button
                  key={c.id}
                  type="button"
                  title={`${tc(c.timestamp_seconds!)} ${c.body.slice(0, 60)}`}
                  aria-label={`Go to ${tc(c.timestamp_seconds!)}: note by ${c.author_name}${c.resolved ? ", done" : ""}`}
                  onClick={() => seek(c.timestamp_seconds!)}
                  className={`pt-mark ${c.resolved ? "is-done" : c.author_type === "client" ? "is-client" : "is-editor"}`}
                  style={{ left: pct(c.timestamp_seconds!) }}
                />
              ))}
        </div>
        <div className="pt-meta">
          <p className="pt-tc tabular">
            {tc(t)} <span>/ {tc(dur)}</span>
          </p>
          <p className="pt-key" aria-hidden="true">
            <span>
              <i className="is-client" /> Client
            </span>
            <span>
              <i className="is-editor" /> Editor
            </span>
            <span>
              <i className="is-done" /> Done
            </span>
          </p>
        </div>
      </div>

      <aside className="card pt-notes" aria-label="Notes">
        <div className="pt-notes-h">
          <h2>Notes</h2>
          <span className="tabular">{top.length}</span>
        </div>
        <ul className="pt-list">
          {top.length === 0 && <li className="pt-empty">No notes yet. Pause on a frame and write what you&apos;d change.</li>}
          {top.map((c) => (
            <li key={c.id} className={`pt-note ${c.resolved ? "is-done" : ""}`}>
              <div className="pt-note-h">
                <Monogram name={c.author_name} />
                <p className="pt-who">
                  <span>{c.author_name}</span>
                  <span className="pt-role">{c.author_type === "editor" ? "Editor" : "Client"}</span>
                  {c.resolved && <span className="pt-role">· Done</span>}
                </p>
                {c.timestamp_seconds != null && (
                  <button type="button" onClick={() => seek(c.timestamp_seconds!)} className="pt-at tabular" aria-label={`Go to ${tc(c.timestamp_seconds)}`}>
                    {tc(c.timestamp_seconds)}
                  </button>
                )}
              </div>
              <p className="pt-body">{c.body}</p>
              {(replies.get(c.id) ?? []).map((r) => (
                <div key={r.id} className="pt-reply">
                  <p>
                    {r.author_name}
                    <span>{r.author_type === "editor" ? "Editor" : "Client"}</span>
                  </p>
                  <p>{r.body}</p>
                </div>
              ))}
              {viewer === "editor" && onResolve && (
                <button type="button" onClick={() => onResolve(c.id, !c.resolved)} className="pt-resolve">
                  <Icon name={c.resolved ? "retainer" : "check"} size={13} weight={2.2} />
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
            className="pt-compose"
          >
            <label htmlFor="note-body" className="sr-only">
              Your note
            </label>
            <textarea
              id="note-body"
              name="body"
              required
              maxLength={4000}
              rows={3}
              placeholder={viewer === "client" ? "What should change here?" : "Reply or add a note"}
              className="input"
              onFocus={() => {
                video.current?.pause();
                setPinnedAt(video.current?.currentTime ?? 0);
              }}
            />
            <div className="pt-compose-f">
              <label className="pt-pin">
                <input type="checkbox" checked={pin} onChange={(e) => setPin(e.target.checked)} className="check" />
                <span>
                  Pin at <b className="tabular">{tc(pinnedAt ?? t)}</b>
                </span>
              </label>
              <button className="btn btn-primary btn-sm" disabled={pending}>
                {pending ? "Sending…" : "Add note"}
              </button>
            </div>
            {state?.error && (
              <p role="alert" className="note note-error pt-err">
                {state.error}
              </p>
            )}
          </form>
        )}
      </aside>
    </div>
  );
}

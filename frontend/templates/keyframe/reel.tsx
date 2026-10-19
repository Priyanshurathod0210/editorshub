"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { clamp, visibleLoop } from "../motion-utils";
import { FINE, useMedia, useSaveData } from "./media";
import { claim, onClaim, playing as holder } from "./playback";
import { frames } from "./ease";
import { pad, type Embed, type ReelPlan, type WorkItem } from "./data";

/** How long each shot of the cut holds: 72 frames, three seconds. */
const SHOT = frames(72);

/** Where a shot starts: a little way in, past any fade from black (15% of its length, 1 to 6 seconds). */
const startAt = (duration: number) => (Number.isFinite(duration) && duration > 4 ? clamp(duration * 0.15, 1, 6) : 0);

/** The full showreel, with sound, mounted only when the visitor asks for it. */
function Full({ full, title }: { full: Embed; title: string }) {
  if (full.kind === "iframe") return <iframe className="kf-reel-full" src={`${full.src}${full.src.includes("?") ? "&" : "?"}autoplay=1`} title={title} allow="autoplay; fullscreen; picture-in-picture" allowFullScreen />;
  return <video className="kf-reel-full" src={full.src} title={title} controls autoPlay playsInline />;
}

/**
 * The reel, in one of two forms (see reelPlan).
 *
 * The cut: the editor's own uploaded videos cut together, muted. A hard cut
 * every 72 frames, the way an editor cuts; each shot starts a little way in;
 * vertical and square pieces sit whole at their own ratio. Only the shot on
 * screen plays and only the next one preloads, and the cut stops off screen.
 * A thin line under the frame shows the shot's time. "Pause" stops it, and
 * reduced motion or data saver start it paused. "Play with sound" swaps in
 * the real showreel when there is one. Keyboard focus on a shot or its
 * caption holds the cut, and on phones a tile playing at the middle of the
 * screen pauses it (one video at a time).
 *
 * The poster: a showreel link alone shows its poster until it's played.
 */
export function KfReel({ plan, title }: { plan: ReelPlan; title: string }) {
  const [full, setFull] = useState(false);
  if (full && plan.full)
    return (
      <div className="kf-reel">
        <div className="kf-reel-frame">
          <Full full={plan.full} title={title} />
        </div>
        <div className="kf-reel-cap">
          <span>{title}</span>
        </div>
      </div>
    );
  if (plan.kind === "poster") return <Poster src={plan.poster} title={title} onPlay={() => setFull(true)} />;
  return <Cut shots={plan.shots} title={title} onFull={plan.full ? () => setFull(true) : null} />;
}

function Poster({ src, title, onPlay }: { src: string | null; title: string; onPlay: () => void }) {
  const [img, setImg] = useState(src);
  return (
    <div className="kf-reel">
      <button type="button" className="kf-reel-frame kf-reel-poster" onClick={onPlay} aria-label={`Play ${title}`}>
        {img && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={img} alt="" onError={() => setImg((cur) => (cur?.includes("maxresdefault") ? cur.replace("maxresdefault", "hqdefault") : null))} />
        )}
        <span className="kf-reel-chip">Play reel</span>
      </button>
      <div className="kf-reel-cap">
        <span>{title}</span>
        <button type="button" className="kf-link" onClick={onPlay}>
          Play with sound
        </button>
      </div>
    </div>
  );
}

function Cut({ shots, title, onFull }: { shots: WorkItem[]; title: string; onFull: (() => void) | null }) {
  const frame = useRef<HTMLDivElement>(null);
  const fill = useRef<HTMLSpanElement>(null);
  const vids = useRef<(HTMLVideoElement | null)[]>([]);
  const st = useRef({ t: 0, cur: 0 });
  const prev = useRef(0);
  const n = shots.length;
  const [cur, setCur] = useState(0);
  // Shots whose files may load: the one on screen and the next; once loaded, a file stays.
  const [loaded, setLoaded] = useState(() => new Set([0, 1 % n]));
  const [near, setNear] = useState(false);
  const [seen, setSeen] = useState(false);
  const still = useMedia("(prefers-reduced-motion: reduce)");
  const sd = useSaveData();
  const [choice, setChoice] = useState<boolean | null>(null);
  const playing = choice ?? (!still && !sd);
  // With Save-Data the files load only once the visitor presses Play; posters until then.
  const files = near && (!sd || choice !== null);
  const [yielded, setYielded] = useState(false);
  const [held, setHeld] = useState(false);
  const run = playing && seen && !yielded && !held;
  // What the button says: a cut a tile has paused offers Play, not Pause.
  const going = playing && !yielded;

  const go = useCallback(
    (i: number) => {
      const s = st.current;
      s.t = 0;
      const next = ((i % n) + n) % n;
      if (next === s.cur) return;
      s.cur = next;
      setCur(next);
      setLoaded((l) => (l.has((next + 1) % n) ? l : new Set([...l, (next + 1) % n])));
    },
    [n],
  );

  // Load nothing until the reel is close to the screen, and play only while it's on screen.
  useEffect(() => {
    const near = new IntersectionObserver(([e]) => e.isIntersecting && setNear(true), { rootMargin: "600px 0px" });
    const seen = new IntersectionObserver(([e]) => setSeen(e.isIntersecting), { threshold: 0.25 });
    near.observe(frame.current!);
    seen.observe(frame.current!);
    return () => {
      near.disconnect();
      seen.disconnect();
    };
  }, []);

  // One video at a time on phones: a tile that takes the claim pauses the cut until it gives it back.
  useEffect(() => {
    if (matchMedia(FINE).matches) return;
    return onClaim(() => setYielded(holder() !== null && holder() !== "reel"));
  }, []);

  // The clock: runs only while the cut plays (and visibleLoop keeps it to the screen), and cuts at 72 frames.
  useEffect(() => {
    const s = st.current;
    const paint = () => fill.current && (fill.current.style.transform = `scaleX(${clamp(s.t / SHOT).toFixed(4)})`);
    if (!run) return void paint();
    let last = 0;
    return visibleLoop(frame.current!, (now) => {
      const dt = last ? Math.min(100, now - last) : 0;
      last = now;
      s.t += dt;
      if (s.t >= SHOT) go(s.cur + 1);
      paint();
    });
  }, [go, run]);

  // Only the shot on screen plays. The one cut away from goes back to its cue point for next time round.
  useEffect(() => {
    if (run && !matchMedia(FINE).matches) claim("reel");
    const was = vids.current[prev.current];
    if (prev.current !== cur && was) {
      was.pause();
      if (was.readyState >= 1) was.currentTime = startAt(was.duration);
    }
    prev.current = cur;
    vids.current.forEach((v, i) => {
      if (!v) return;
      if (i === cur && run) v.play().catch(() => {});
      else v.pause();
    });
  }, [cur, run, files, loaded]);

  const shot = shots[cur];
  return (
    <div
      className="kf-reel"
      // Focus on a shot or the caption holds the cut, so the focused link doesn't cut away under it.
      onFocus={(e) => setHeld(!e.target.closest(".kf-reel-ctl"))}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setHeld(false)}
    >
      <div ref={frame} className="kf-reel-frame kf-reel-cut">
        {shots.map((it, i) => (
          <Link key={it.id} href={it.href} className={`kf-reel-shot${i === cur ? " is-on" : ""}`} tabIndex={i === cur ? 0 : -1} aria-hidden={i !== cur} aria-label={`Open ${it.title}`}>
            <video
              ref={(v) => void (vids.current[i] = v)}
              src={files && loaded.has(i) ? (it.video ?? undefined) : undefined}
              poster={near && loaded.has(i) ? (it.thumb ?? undefined) : undefined}
              onLoadedMetadata={(e) => (e.currentTarget.currentTime = startAt(e.currentTarget.duration))}
              muted
              playsInline
              preload="auto"
              loop={n === 1}
            />
          </Link>
        ))}
        <span className="kf-reel-time" aria-hidden="true">
          <span ref={fill} />
        </span>
      </div>
      <div className="kf-reel-cap">
        <Link href={shot.href} className="kf-reel-now">
          <span className="kf-mu">{pad(shot.n)}</span> {shot.title}
          {shot.client && <span className="kf-mu"> for {shot.client}</span>}
        </Link>
        <span className="kf-reel-ctl">
          <button
            type="button"
            className="kf-link"
            onClick={() => {
              // Play on a phone takes the claim back from the tile that paused the cut.
              if (!going && !matchMedia(FINE).matches) claim("reel");
              setChoice(!going);
            }}
            aria-label={going ? `Pause ${title}` : `Play ${title}`}
          >
            {going ? "Pause" : "Play"}
          </button>
          {onFull && (
            <button type="button" className="kf-link" onClick={onFull}>
              Play with sound
            </button>
          )}
        </span>
      </div>
    </div>
  );
}

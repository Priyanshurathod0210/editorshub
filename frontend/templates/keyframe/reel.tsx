"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent as RKeyboardEvent, type RefObject } from "react";
import { clamp, reducedMotion, visibleLoop } from "../motion-utils";
import { curveStore } from "./ease";
import { timecode } from "./comp";
import type { WorkItem } from "./work";
import { useMedia } from "./media";

export type ReelSource = { kind: "iframe" | "video"; src: string } | null;

/** YouTube's own poster for a video id, when the reel is on YouTube. */
function youtubePoster(src: string) {
  const id = src.match(/\/embed\/([\w-]{6,})/)?.[1];
  return id ? `https://i.ytimg.com/vi/${id}/maxresdefault.jpg` : null;
}

/**
 * Opens a frame as it scrolls up the screen: from an inset, rounded card to
 * the full width of the page, through the site's curve, the way a precomp
 * scales up to fill the comp. Writes the eased progress to --e.
 */
function useOpening(frame: RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    const el = frame.current;
    if (!el) return;
    if (reducedMotion()) {
      el.style.setProperty("--e", "1");
      return;
    }
    let raf = 0;
    const update = () => {
      raf = 0;
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight;
      // 0 when the frame's top enters the bottom of the screen, 1 once its centre reaches the centre.
      const p = clamp((vh - r.top) / (vh / 2 + r.height / 2));
      el.style.setProperty("--e", curveStore.ease(p).toFixed(4));
    };
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    let listening = false;
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting && !listening) {
        listening = true;
        window.addEventListener("scroll", schedule, { passive: true });
        window.addEventListener("resize", schedule);
        schedule();
      } else if (!e.isIntersecting && listening) {
        listening = false;
        window.removeEventListener("scroll", schedule);
        window.removeEventListener("resize", schedule);
      }
    });
    io.observe(el);
    const unsub = curveStore.subscribe(schedule);
    update();
    return () => {
      io.disconnect();
      unsub();
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [frame]);
}

/**
 * The showreel, opening as it scrolls in (useOpening). Nothing heavy loads
 * until the visitor presses play: the embed (YouTube or Vimeo) or the file
 * is mounted on click, so the page stays fast.
 */
export function KfReel({ source, poster, title, label, ratio }: { source: ReelSource; poster: string | null; title: string; label: string; ratio: number }) {
  const frame = useRef<HTMLDivElement>(null);
  const [on, setOn] = useState(false);
  const [img, setImg] = useState(poster ?? (source?.kind === "iframe" ? youtubePoster(source.src) : null));

  useOpening(frame);

  const src = source?.kind === "iframe" ? `${source.src}${source.src.includes("?") ? "&" : "?"}autoplay=1` : source?.src;

  return (
    <div ref={frame} className="kf-reel-frame" style={{ ["--r" as string]: ratio }}>
      <div className="kf-reel-clip">
        {on && source ? (
          source.kind === "iframe" ? (
            <iframe src={src} title={title} allow="autoplay; fullscreen; picture-in-picture" allowFullScreen />
          ) : (
            <video src={src} title={title} controls autoPlay playsInline />
          )
        ) : (
          <button type="button" className="kf-reel-play" onClick={() => source && setOn(true)} disabled={!source} data-cursor={source ? "Play" : ""} aria-label={source ? `Play ${title}` : title}>
            {img ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={img}
                alt=""
                onError={() => setImg((cur) => (cur?.includes("maxresdefault") ? cur.replace("maxresdefault", "hqdefault") : null))}
              />
            ) : (
              <span className="kf-reel-blank" />
            )}
            <span className="kf-reel-meta">
              <span>{label}</span>
              <span>{title}</span>
            </span>
            {source && (
              <span className="kf-reel-btn" aria-hidden="true">
                <svg viewBox="0 0 12 12">
                  <path d="M3 1.5v9l7.5-4.5z" />
                </svg>
                Play reel
              </span>
            )}
          </button>
        )}
      </div>
    </div>
  );
}

/** How long each shot holds in the auto reel, in seconds. */
const SHOT = 2.8;

/**
 * The auto reel, for editors without a showreel link: their own work cut
 * into one. Each piece holds for a few seconds and the next wipes in through
 * the site's curve; wide work fills the frame and vertical or square work
 * sits centred at its real ratio inside the comp's safe guides. Uploaded
 * videos play muted in their slot; everything else plays as its poster.
 * Under the frame, the edit itself: one clip per piece, a playhead, and a
 * pause button. It never runs off screen, and reduced motion holds the cut.
 */
export function KfMontage({ items, title, label }: { items: WorkItem[]; title: string; label: string }) {
  const root = useRef<HTMLDivElement>(null);
  useOpening(root);
  const fills = useRef<(HTMLSpanElement | null)[]>([]);
  const vids = useRef<(HTMLVideoElement | null)[]>([]);
  const tc = useRef<HTMLSpanElement>(null);
  const st = useRef({ t: 0, cur: 0, playing: true });
  const shown = useRef(-1);
  const [cur, setCur] = useState(0);
  const [prev, setPrev] = useState<number | null>(null);
  // Reduced motion holds the cut until the visitor presses play.
  const still = useMedia("(prefers-reduced-motion: reduce)");
  const [choice, setChoice] = useState<boolean | null>(null);
  const playing = choice ?? !still;
  const [near, setNear] = useState(false);
  const n = items.length;

  const go = useCallback(
    (i: number) => {
      const s = st.current;
      const next = ((i % n) + n) % n;
      s.t = 0;
      if (next === s.cur) return;
      setPrev(s.cur);
      s.cur = next;
      setCur(next);
    },
    [n],
  );

  useEffect(() => {
    const el = root.current!;
    const s = st.current;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setNear(true), { rootMargin: "400px 0px" });
    io.observe(el);
    let last = 0;
    const stop = visibleLoop(el, (now) => {
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
      last = now;
      if (s.playing) s.t += dt;
      if (s.t >= SHOT) go(s.cur + 1);
      const f = fills.current[s.cur];
      if (f) f.style.transform = `scaleX(${Math.min(1, s.t / SHOT).toFixed(4)})`;
      if (tc.current) tc.current.textContent = timecode(s.cur * SHOT + s.t);
    });
    return () => {
      io.disconnect();
      stop();
      last = 0;
    };
  }, [go]);

  // Only the shot on screen plays; the rest wait at their first frame.
  useEffect(() => {
    st.current.playing = playing;
    vids.current.forEach((v, i) => {
      if (!v) return;
      if (i === cur && playing) {
        // A new shot starts from its top; resuming after a pause carries on.
        if (shown.current !== cur) v.currentTime = 0;
        v.play().catch(() => {});
      } else v.pause();
    });
    shown.current = cur;
    fills.current.forEach((f, i) => f && i !== cur && (f.style.transform = i < cur ? "scaleX(1)" : "scaleX(0)"));
  }, [cur, playing]);

  const toggle = () => setChoice(!playing);
  const onKey = (e: RKeyboardEvent) => {
    if (e.key === "ArrowRight") go(st.current.cur + 1);
    else if (e.key === "ArrowLeft") go(st.current.cur - 1);
    else return;
    e.preventDefault();
  };

  const shot = items[cur];
  return (
    <div ref={root} className="kf-reel-frame kf-mont" style={{ ["--r" as string]: 16 / 9 }} onKeyDown={onKey}>
      <div className="kf-reel-clip kf-mont-frame">
        {items.map((it, i) => (
          <Link
            key={it.id}
            href={it.href}
            className={`kf-mont-shot${i === cur ? " is-on" : i === prev ? " was" : ""}`}
            data-shape={Math.abs(it.ratio - 16 / 9) < 0.2 ? "fill" : it.ratio > 16 / 9 ? "wide" : "narrow"}
            style={{ ["--r" as string]: it.ratio, ["--d" as string]: `${SHOT}s` }}
            aria-hidden={i !== cur}
            tabIndex={i === cur ? 0 : -1}
            aria-label={`Open ${it.title}`}
            data-cursor="Open"
          >
            <span className="kf-mont-media">
              {it.video ? (
                <video ref={(v) => void (vids.current[i] = v)} src={near ? it.video : undefined} poster={it.thumb ?? undefined} muted loop playsInline preload="none" />
              ) : it.thumb ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={near || i === 0 ? it.thumb : undefined} alt="" decoding="async" />
              ) : null}
            </span>
          </Link>
        ))}
        <span className="kf-reel-meta kf-mont-meta" aria-hidden="true">
          <span>{label}</span>
          <span>{title}</span>
        </span>
        <span className="kf-mont-now" aria-live="polite">
          <span>{String(cur + 1).padStart(2, "0")}</span> {shot.title}
          {shot.category && <em>{shot.category}</em>}
        </span>
      </div>
      <div className="kf-mont-tl">
        <button type="button" className="kf-tl-play" onClick={toggle} aria-label={playing ? "Pause the reel" : "Play the reel"} data-cursor={playing ? "Pause" : "Play"}>
          {playing ? (
            <svg viewBox="0 0 12 12" aria-hidden="true">
              <rect x="2" y="1.5" width="2.6" height="9" />
              <rect x="7.4" y="1.5" width="2.6" height="9" />
            </svg>
          ) : (
            <svg viewBox="0 0 12 12" aria-hidden="true">
              <path d="M3 1.5v9l7.5-4.5z" />
            </svg>
          )}
        </button>
        <ol className="kf-mont-clips">
          {items.map((it, i) => (
            <li key={it.id} className={i === cur ? "is-on" : undefined}>
              <button type="button" aria-current={i === cur ? "true" : undefined} onClick={() => go(i)} data-cursor="Cut">
                <span className="kf-mont-fill" ref={(el) => void (fills.current[i] = el)} aria-hidden="true" />
                <span className="kf-mont-n">{String(i + 1).padStart(2, "0")}</span>
                <span className="kf-mont-t">{it.title}</span>
              </button>
            </li>
          ))}
        </ol>
        <span ref={tc} className="kf-tl-tc">
          00:00:00:00
        </span>
      </div>
    </div>
  );
}

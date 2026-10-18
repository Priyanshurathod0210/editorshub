"use client";

import Link from "next/link";
import { ViewTransition, useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { reducedMotion } from "../motion-utils";
import { useMedia } from "./media";
import { cssCurve, curveStore } from "./ease";

export type WorkItem = {
  id: string;
  href: string;
  title: string;
  client: string | null;
  category: string | null;
  year: number | null;
  role: string | null;
  ratio: number;
  aspect: string;
  thumb: string | null;
  /** A direct video file (an upload or an .mp4 link): it loops silently as the preview. */
  video: string | null;
};

/**
 * A muted loop for a tile. The file isn't requested until the tile is near
 * the screen; on a mouse it plays while hovered, on touch screens while the
 * tile is mostly in view. Reduced motion keeps the still.
 */
function Loop({ src, poster, hot }: { src: string; poster: string | null; hot: boolean }) {
  const v = useRef<HTMLVideoElement>(null);
  const [near, setNear] = useState(false);
  const [inView, setInView] = useState(false);
  const touch = !useMedia("(hover: hover) and (pointer: fine)");

  useEffect(() => {
    const el = v.current!;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) setNear(true);
        setInView(e.intersectionRatio > 0.6);
      },
      { rootMargin: "300px 0px", threshold: [0, 0.6] },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const play = !reducedMotion() && near && (touch ? inView : hot);
  useEffect(() => {
    const el = v.current;
    if (!el || !near) return;
    if (play) el.play().catch(() => {});
    else el.pause();
  }, [play, near]);

  return <video ref={v} className="kf-tile-media" src={near ? src : undefined} poster={poster ?? undefined} muted loop playsInline preload={poster ? "none" : "metadata"} aria-hidden="true" />;
}

function Tile({ item, index, hidden }: { item: WorkItem; index: number; hidden: boolean }) {
  const [hot, setHot] = useState(false);
  const meta = [item.client, item.year].filter(Boolean).join(" · ");
  return (
    <li className="kf-tile" data-id={item.id} hidden={hidden} style={{ ["--r" as string]: item.ratio }}>
      <Link href={item.href} className="kf-tile-link" onPointerEnter={() => setHot(true)} onPointerLeave={() => setHot(false)} onFocus={() => setHot(true)} onBlur={() => setHot(false)} data-cursor="Open">
        <ViewTransition name={`kf-media-${item.id}`} share="kf-morph" default="none">
          <div className="kf-tile-frame">
            {item.video ? (
              <Loop src={item.video} poster={item.thumb} hot={hot} />
            ) : item.thumb ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img className="kf-tile-media" src={item.thumb} alt="" loading="lazy" decoding="async" />
            ) : (
              <span className="kf-tile-media kf-tile-blank" />
            )}
            <span className="kf-tile-tag">{item.aspect}</span>
          </div>
        </ViewTransition>
        <span className="kf-tile-cap">
          <span className="kf-tile-n">{String(index + 1).padStart(2, "0")}</span>
          <span className="kf-tile-title">{item.title}</span>
          <span className="kf-tile-meta">{meta}</span>
          {item.category && <span className="kf-tile-cat">{item.category}</span>}
        </span>
      </Link>
    </li>
  );
}

/** The project page's media, paired with its tile so navigation morphs one into the other. */
export function MediaMorph({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <ViewTransition name={`kf-media-${id}`} share="kf-morph" default="none">
      {children}
    </ViewTransition>
  );
}

/**
 * The work index. Tiles keep their real aspect ratios (motion work is 16:9,
 * 9:16, 1:1 and 4:5 side by side) in justified rows: every tile in a row is
 * the same height and the row fills the width, worked out by flexbox from
 * each tile's ratio, so it needs no measuring. Filtering by type moves the
 * tiles to their new places (FLIP) through the visitor's curve.
 */
export function KfWork({ items }: { items: WorkItem[] }) {
  const cats = useMemo(() => {
    const seen = new Map<string, string>();
    items.forEach((i) => i.category && !seen.has(i.category.toLowerCase()) && seen.set(i.category.toLowerCase(), i.category));
    return [...seen.values()];
  }, [items]);
  const [cat, setCat] = useState<string | null>(null);
  const list = useRef<HTMLUListElement>(null);
  const visible = (i: WorkItem) => !cat || i.category?.toLowerCase() === cat.toLowerCase();
  const shown = items.filter(visible);

  const choose = (next: string | null) => {
    const ul = list.current;
    if (!ul || next === cat) return;
    if (reducedMotion() || !("animate" in ul)) {
      setCat(next);
      return;
    }
    const rects = new Map<string, DOMRect>();
    ul.querySelectorAll<HTMLElement>(".kf-tile:not([hidden])").forEach((t) => rects.set(t.dataset.id!, t.querySelector(".kf-tile-frame")!.getBoundingClientRect()));
    flushSync(() => setCat(next));
    const easing = cssCurve(curveStore.get());
    ul.querySelectorAll<HTMLElement>(".kf-tile:not([hidden])").forEach((t, i) => {
      const was = rects.get(t.dataset.id!);
      const now = t.querySelector(".kf-tile-frame")!.getBoundingClientRect();
      if (was) {
        const s = was.width / now.width;
        t.animate([{ transformOrigin: "0 0", transform: `translate(${was.left - now.left}px, ${was.top - now.top}px) scale(${s})` }, { transformOrigin: "0 0", transform: "none" }], { duration: 760, easing });
      } else {
        t.animate([{ opacity: 0, transform: "translateY(24px) scale(.94)" }, { opacity: 1, transform: "none" }], { duration: 640, delay: 40 * i, easing, fill: "backwards" });
      }
    });
  };

  return (
    <div className="kf-work-body">
      {cats.length > 1 && (
        <div className="kf-filter" role="group" aria-label="Filter by type">
          <button type="button" aria-pressed={cat === null} onClick={() => choose(null)}>
            All <sup>{items.length}</sup>
          </button>
          {cats.map((c) => (
            <button key={c} type="button" aria-pressed={cat === c} onClick={() => choose(c)}>
              {c} <sup>{items.filter((i) => i.category?.toLowerCase() === c.toLowerCase()).length}</sup>
            </button>
          ))}
        </div>
      )}
      <ul ref={list} className="kf-grid" aria-live="polite">
        {items.map((item) => (
          <Tile key={item.id} item={item} index={shown.indexOf(item)} hidden={!visible(item)} />
        ))}
      </ul>
    </div>
  );
}

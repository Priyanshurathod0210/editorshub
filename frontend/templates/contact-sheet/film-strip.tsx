"use client";

import { useEffect, useRef } from "react";
import { follower, reducedMotion, visibleLoop } from "../motion-utils";

type Frame = { thumb: string | null; label: string };

/**
 * Contact Sheet hero: a strip of film laid across the page. It advances
 * frame-by-frame with the scroll (quantised to whole frames, like a
 * winder, then eased), and a grease-pencil loop redraws itself around the
 * selected frame each time the strip settles.
 */
export function FilmStrip({ frames }: { frames: Frame[] }) {
  const strip = useRef<HTMLDivElement>(null);
  const pencil = useRef<SVGPathElement>(null);

  useEffect(() => {
    const el = strip.current;
    const path = pencil.current;
    if (!el || !path) return;
    // Non-scaling stroke: dash lengths are in screen px, so overshoot the path length.
    const len = path.getTotalLength() * 3;
    path.style.strokeDasharray = `${len}`;
    path.style.strokeDashoffset = `${len}`;
    if (reducedMotion()) {
      path.style.strokeDashoffset = "0";
      return;
    }
    const pos = follower(0, 70);
    const ink = follower(len, 30);
    let last = performance.now(), lastFrame = -1;
    const loop = (t: number) => {
      const dt = Math.min(0.05, (t - last) / 1000);
      last = t;
      const fw = el.firstElementChild ? (el.firstElementChild as HTMLElement).offsetWidth : 300;
      const frame = Math.round(window.scrollY / 140);
      pos.set(-frame * fw);
      const x = pos.step(dt);
      el.style.transform = `translate3d(${x}px,0,0)`;
      if (frame !== lastFrame) {
        // Wipe and redraw the pencil loop whenever the strip lands on a new frame.
        ink.jump(len);
        ink.set(0);
        lastFrame = frame;
      }
      const settled = Math.abs(x - pos.get()) < 1 && Math.abs(-frame * fw - x) < 2;
      path.style.strokeDashoffset = String(settled ? ink.step(dt) : len);
    };
    return visibleLoop(el.parentElement!, (t) => { if (t - last > 1000) last = t; loop(t); });
  }, []);

  const list = frames.length ? frames : Array.from({ length: 8 }, (_, i) => ({ thumb: null, label: `${i + 1}` }));
  const loopFrames = [...list, ...list, ...list, ...list].slice(0, Math.max(16, list.length * 3));

  return (
    <div className="cs-strip-wrap" aria-hidden="true">
      <div className="cs-strip" ref={strip}>
        {loopFrames.map((f, i) => (
          <div key={i} className="cs-frame">
            <span className="cs-edge">
              {"KODAK 5219"} <b>{i + 1}</b>
              {i % 2 ? "A" : ""} ▸
            </span>
            <div className="cs-frame-img" style={f.thumb ? { backgroundImage: `url(${JSON.stringify(f.thumb)})` } : undefined}>
              {!f.thumb && <span>{f.label}</span>}
            </div>
          </div>
        ))}
      </div>
      <svg className="cs-pencil" viewBox="0 0 320 220" preserveAspectRatio="none">
        <path ref={pencil} d="M40 118 C 36 52, 128 18, 196 26 C 278 36, 306 96, 288 150 C 270 204, 160 214, 92 196 C 38 182, 22 140, 58 104 C 70 92, 84 86, 96 84" />
      </svg>
    </div>
  );
}

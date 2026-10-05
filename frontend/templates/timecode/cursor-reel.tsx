"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { follower, reducedMotion, visibleLoop } from "../motion-utils";

type Item = { id: string; href: string; title: string; meta: string; thumb: string | null; tc: string; role: string | null };

/**
 * The work index as a list of clips. Hovering a row brings its still up
 * under the pointer on a spring (lagging slightly, like a jog wheel), and
 * the row's title tracks out while its timecode lights up.
 */
export function CursorReel({ items }: { items: Item[] }) {
  const box = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState<number | null>(null);

  useEffect(() => {
    const el = box.current;
    if (!el || reducedMotion()) return;
    const fx = follower(0, 120);
    const fy = follower(0, 120);
    const fr = follower(0, 60);
    let lastX = 0;
    const move = (e: PointerEvent) => {
      fx.set(e.clientX);
      fy.set(e.clientY);
      fr.set(Math.max(-12, Math.min(12, (e.clientX - lastX) * 0.6)));
      lastX = e.clientX;
    };
    window.addEventListener("pointermove", move);
    let last = performance.now();
    const loop = (t: number) => {
      const dt = Math.min(0.05, (t - last) / 1000);
      last = t;
      fr.set(fr.get() * 0.9);
      el.style.transform = `translate3d(${fx.step(dt)}px, ${fy.step(dt)}px, 0) translate(-50%, -50%) rotate(${fr.step(dt)}deg)`;
    };
    const stop = visibleLoop(el.previousElementSibling ?? el, (t) => { if (t - last > 1000) last = t; loop(t); });
    return () => {
      stop();
      window.removeEventListener("pointermove", move);
    };
  }, []);

  const current = active !== null ? items[active] : null;
  return (
    <>
      <ol className="tc-reel" onPointerLeave={() => setActive(null)}>
        {items.map((it, i) => (
          <li key={it.id} className={active === i ? "is-on" : active !== null ? "is-off" : ""} onPointerEnter={() => setActive(i)}>
            <Link href={it.href} onFocus={() => setActive(i)} onBlur={() => setActive(null)}>
              <span className="tc-reel-tc">{it.tc}</span>
              <span className="tc-reel-title">{it.title}</span>
              <span className="tc-reel-meta">
                {it.meta}
                {it.role && <em> · {it.role}</em>}
              </span>
            </Link>
          </li>
        ))}
      </ol>
      <div ref={box} className={`tc-float ${current?.thumb ? "is-visible" : ""}`} aria-hidden="true">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {current?.thumb && <img src={current.thumb} alt="" />}
      </div>
    </>
  );
}

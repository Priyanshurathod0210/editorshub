"use client";

/**
 * A headline whose letters respond to the cursor through the display face's
 * own axes: letters near the pointer grow heavier and wider (Mona Sans wght
 * and wdth), far ones relax. Each letter has a fixed advance measured at rest,
 * so the line never reflows while it breathes.
 *
 * Touch devices get one slow wave through the line when it scrolls into view.
 * Reduced motion: static.
 */
import { Fragment, useEffect, useRef } from "react";
import { Spring, clamp } from "@/lib/motion/math";
import { ticker } from "@/lib/motion/ticker";
import { getPointer } from "@/lib/motion/pointer";

const REST = { wght: 480, wdth: 112 };
const PEAK = { wght: 880, wdth: 125 };

export function ProximityType({ text, className = "", as: Tag = "h2" }: { text: string; className?: string; as?: "h2" | "p" }) {
  const ref = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const el = ref.current!;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const chars = [...el.querySelectorAll<HTMLElement>("[data-ch]")];
    const springs = chars.map(() => new Spring(0, { stiffness: 160, ratio: 0.8, precision: 0.002 }));
    let centers: { x: number; y: number }[] = [];
    let radius = 200;
    let inView = false;

    const measure = () => {
      // Lock each letter's advance at its resting width so nothing reflows.
      chars.forEach((c) => {
        c.style.width = "";
        c.style.fontVariationSettings = `"wght" ${REST.wght}, "wdth" ${REST.wdth}`;
      });
      chars.forEach((c) => (c.style.width = `${c.getBoundingClientRect().width}px`));
      radius = Math.max(120, (parseFloat(getComputedStyle(el).fontSize) || 100) * 2.4);
    };

    let px = -1e4, py = -1e4;
    let stop: (() => void) | null = null;
    const read = () => {
      centers = chars.map((c) => {
        const r = c.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      });
    };
    const write = (_t: number, dt: number) => {
      let moving = false;
      chars.forEach((c, i) => {
        const k = centers[i] ? Math.hypot(centers[i].x - px, (centers[i].y - py) * 1.4) / radius : 9;
        springs[i].set(clamp(1 - k * k, 0, 1));
        moving = springs[i].step(dt) || moving;
        const v = springs[i].value;
        const w = REST.wght + (PEAK.wght - REST.wght) * v;
        const s = REST.wdth + (PEAK.wdth - REST.wdth) * v;
        c.style.fontVariationSettings = `"wght" ${w.toFixed(0)}, "wdth" ${s.toFixed(1)}`;
      });
      if (!moving && !inView) halt();
    };
    const run = () => {
      if (stop) return;
      const a = ticker.add(read, "read");
      const b = ticker.add(write, "write");
      stop = () => {
        a();
        b();
      };
    };
    const halt = () => {
      stop?.();
      stop = null;
    };

    const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    const unPointer = getPointer().on((p) => {
      if (!inView) return;
      px = p.inside ? p.x : -1e4;
      py = p.inside ? p.y : -1e4;
      run();
    });

    let wave = 0;
    const io = new IntersectionObserver(([e]) => {
      inView = e.isIntersecting;
      if (inView) {
        run();
        if (!fine) {
          // one slow sweep across the line on touch
          const t0 = performance.now();
          cancelAnimationFrame(wave);
          const sweep = (t: number) => {
            const k = (t - t0) / 2400;
            const r = el.getBoundingClientRect();
            px = r.left - radius + (r.width + radius * 2) * k;
            py = r.top + r.height / 2;
            if (k < 1) wave = requestAnimationFrame(sweep);
            else px = -1e4;
          };
          wave = requestAnimationFrame(sweep);
        }
      }
    });
    io.observe(el);

    measure();
    document.fonts?.ready.then(measure);
    const ro = new ResizeObserver(measure);
    ro.observe(el);

    return () => {
      halt();
      unPointer();
      io.disconnect();
      ro.disconnect();
      cancelAnimationFrame(wave);
    };
  }, []);

  const words = text.split(" ");
  return (
    <Tag ref={ref} className={`pt ${className}`}>
      <span className="sr-only">{text}</span>
      {words.map((w, wi) => (
        <Fragment key={wi}>
          <span className="pt-word" aria-hidden="true">
            {[...w].map((ch, ci) => (
              <span key={ci} className="pt-ch" data-ch>
                {ch}
              </span>
            ))}
          </span>
          {/* the space sits between the words: inside an inline-block it would collapse */}
          {wi < words.length - 1 ? " " : null}
        </Fragment>
      ))}
    </Tag>
  );
}

"use client";

/**
 * A drop of liquid glass that rides the cursor over the hero headline.
 *
 * It is a real lens, in every browser: the lens holds a live copy of the
 * headline, magnified about its own centre and refracted through a circular
 * displacement map (lib/glass) applied with an element filter, which Safari
 * and Firefox render too. The rim bends the type the way a thick convex drop
 * does, with a touch of chromatic dispersion.
 *
 * Physics: position follows the pointer on an underdamped spring (it lags,
 * overshoots slightly and settles: liquid, not mechanical), and the drop
 * stretches along its direction of travel in proportion to speed. On touch it
 * drifts on its own while the hero is in view; it fades out as the page
 * starts to scroll.
 */
import { useEffect, useRef, type RefObject } from "react";
import { Spring, clamp } from "@/lib/motion/math";
import { ticker } from "@/lib/motion/ticker";
import { getScroll } from "@/lib/motion/scroll";
import { glassFilter } from "@/lib/glass/filters";

const MAG = 1.24;

export function HeroLens({ titleRef }: { titleRef: RefObject<HTMLElement | null> }) {
  const lens = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const holder = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const L = lens.current!, I = inner.current!, Hd = holder.current!, title = titleRef.current;
    if (!title) return;
    const host = L.offsetParent as HTMLElement | null;
    if (!host) return;

    // A static copy of the headline, without ids or refs.
    const copy = title.cloneNode(true) as HTMLElement;
    copy.removeAttribute("data-cursor");
    copy.setAttribute("aria-hidden", "true");
    copy.querySelectorAll("[id]").forEach((n) => n.removeAttribute("id"));
    copy.querySelectorAll(".sr-only").forEach((n) => n.remove());
    copy.classList.add("hf-title-copy");
    Hd.replaceChildren(copy);

    let size = 200;
    let t = { x: 0, y: 0, w: 0, h: 0 }; // title box in host coordinates
    let rest = { x: 0, y: 0 };
    const sp = { stiffness: 120, ratio: 0.62, precision: 0.05 };
    const x = new Spring(0, sp), y = new Spring(0, sp);
    let tracking = false;
    let fineSeen = false;
    let fade = 1;

    const layout = () => {
      const hr = host.getBoundingClientRect();
      const r = title.getBoundingClientRect();
      t = { x: r.left - hr.left, y: r.top - hr.top, w: r.width, h: r.height };
      const fs = parseFloat(getComputedStyle(title).fontSize) || 120;
      size = Math.round(clamp(fs * 1.55, 120, 260));
      rest = { x: t.x + t.w * 0.66, y: t.y + t.h * 0.27 };
      if (!tracking) {
        x.jump(rest.x);
        y.jump(rest.y);
      }
      L.style.width = L.style.height = `${size}px`;
      // copy the headline's computed width so lines break identically
      copy.style.width = `${t.w}px`;
      const id = glassFilter({ width: size, height: size, radius: size / 2, bezel: size * 0.3, strength: size * 0.13, dispersion: 1, blur: 0, saturate: 1.15 });
      I.style.filter = `url(#${id})`;
      I.dataset.glassFilter = id;
      paint(0);
    };

    const paint = (vel: number, vx = 0, vy = 0) => {
      const cx = x.value, cy = y.value;
      const left = cx - size / 2, top = cy - size / 2;
      // Stretch along the direction of travel, squash across it (volume ~ preserved).
      const s = clamp(vel / 2800, 0, 0.2);
      const ang = (Math.atan2(vy, vx) * 180) / Math.PI;
      L.style.transform = `translate3d(${left.toFixed(2)}px, ${top.toFixed(2)}px, 0) rotate(${ang.toFixed(1)}deg) scale(${(1 + s).toFixed(3)}, ${(1 - s * 0.7).toFixed(3)}) rotate(${(-ang).toFixed(1)}deg)`;
      // The copy sits where the real headline is, as seen from inside the lens,
      // magnified about the lens centre.
      Hd.style.transformOrigin = `${(size / 2).toFixed(2)}px ${(size / 2).toFixed(2)}px`;
      Hd.style.transform = `scale(${MAG})`;
      copy.style.transform = `translate3d(${(t.x - left).toFixed(2)}px, ${(t.y - top).toFixed(2)}px, 0)`;
      L.style.opacity = fade.toFixed(3);
    };

    let stop: (() => void) | null = null;
    let lastVx = 0, lastVy = 0;
    const frame = (time: number, dt: number) => {
      if (!fineSeen) {
        // touch: drift slowly through the headline
        const k = time / 1000;
        x.set(rest.x + Math.sin(k * 0.35) * t.w * 0.3);
        y.set(rest.y + Math.sin(k * 0.52 + 1) * t.h * 0.22);
      }
      const px = x.value, py = y.value;
      const a = x.step(dt), b = y.step(dt);
      const vx = (x.value - px) / Math.max(dt, 1e-3), vy = (y.value - py) / Math.max(dt, 1e-3);
      lastVx = lastVx * 0.7 + vx * 0.3;
      lastVy = lastVy * 0.7 + vy * 0.3;
      paint(Math.hypot(lastVx, lastVy), lastVx, lastVy);
      if (!a && !b && fineSeen && Math.hypot(lastVx, lastVy) < 2) {
        stop?.();
        stop = null;
      }
    };
    const run = () => {
      if (!stop && fade > 0) stop = ticker.add(frame, "write");
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      fineSeen = true;
      const hr = host.getBoundingClientRect();
      const px = e.clientX - hr.left, py = e.clientY - hr.top;
      const m = size * 0.35;
      const inside = px > t.x - m && px < t.x + t.w + m && py > t.y - m && py < t.y + t.h + m;
      tracking = inside;
      if (inside) {
        x.set(clamp(px, t.x, t.x + t.w));
        y.set(clamp(py, t.y, t.y + t.h));
      } else {
        x.set(rest.x);
        y.set(rest.y);
      }
      run();
    };

    const unScroll = getScroll().on((s) => {
      const f = 1 - clamp(s.y / ((s.vh || window.innerHeight) * 0.22));
      if (Math.abs(f - fade) < 0.001) return;
      fade = f;
      L.style.opacity = fade.toFixed(3);
      L.style.visibility = fade <= 0 ? "hidden" : "";
      if (fade > 0) run();
      else {
        stop?.();
        stop = null;
      }
    });

    layout();
    const ro = new ResizeObserver(layout);
    ro.observe(title);
    document.fonts?.ready.then(layout);
    window.addEventListener("pointermove", onMove, { passive: true });
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) run();

    return () => {
      stop?.();
      unScroll();
      ro.disconnect();
      window.removeEventListener("pointermove", onMove);
    };
  }, [titleRef]);

  return (
    <div ref={lens} className="hf-lens" aria-hidden="true">
      <div ref={inner} className="hf-lens-in">
        <div ref={holder} className="hf-lens-holder" />
      </div>
      <i className="hf-lens-rim" />
    </div>
  );
}

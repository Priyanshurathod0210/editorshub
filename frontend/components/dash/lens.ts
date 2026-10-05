"use client";

/**
 * The selection lens: a drop of liquid glass that marks the current place in
 * a navigation list and flows to the next one when it changes.
 *
 * Position runs on slightly underdamped springs, so it overshoots a hair and
 * settles like a liquid. While it travels it stretches along its path and
 * thins across it in proportion to speed (volume roughly kept: the cross
 * scale is 1/sqrt(stretch)), then relaxes back into a capsule as it lands.
 * Only transform is animated: the lens keeps one size, so its refraction map
 * is built once (components/glass) and never regenerated mid-flight.
 *
 * The lens is placed with offsetLeft/offsetTop, relative to the nav (which
 * must be positioned, so it is the offsetParent of both the lens and the
 * items), so scrolling the nav never desyncs it.
 */
import { useEffect, useRef, type RefObject } from "react";
import { Spring, clamp } from "@/lib/motion/math";
import { ticker } from "@/lib/motion/ticker";
import { useIsoLayoutEffect } from "@/components/motion/hooks";

type LensState = { x: Spring; y: Spring; placed: boolean; stop: (() => void) | null };

/** Seat the lens on the target item, springing there or jumping. */
function seat(n: HTMLElement, L: HTMLElement, target: string | null, axis: "x" | "y", state: { current: LensState | null }, animate: boolean) {
  const el = target ? n.querySelector<HTMLElement>(`[data-lens="${CSS.escape(target)}"]`) : null;
  // Hidden variant (display: none at this breakpoint) or no target: rest out of sight.
  if (!el || n.getClientRects().length === 0) {
    L.style.opacity = "0";
    if (state.current) state.current.placed = false;
    return;
  }
  const tx = el.offsetLeft, ty = el.offsetTop;
  L.style.width = `${el.offsetWidth}px`;
  L.style.height = `${el.offsetHeight}px`;
  L.style.opacity = "1";

  const s = (state.current ??= {
    x: new Spring(tx, { stiffness: 300, ratio: 0.72, precision: 0.15 }),
    y: new Spring(ty, { stiffness: 300, ratio: 0.72, precision: 0.15 }),
    placed: false,
    stop: null,
  });
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!animate || !s.placed || reduced) {
    s.stop?.();
    s.stop = null;
    s.x.jump(tx);
    s.y.jump(ty);
    s.placed = true;
    L.style.transform = `translate3d(${tx}px, ${ty}px, 0)`;
    return;
  }
  s.x.set(tx);
  s.y.set(ty);
  if (s.stop) return;
  s.stop = ticker.add((_t, dt) => {
    const mx = s.x.step(dt);
    const my = s.y.step(dt);
    const v = Math.abs(axis === "y" ? s.y.velocity : s.x.velocity);
    const stretch = 1 + clamp(v / 2200, 0, 0.45);
    const cross = 1 / Math.sqrt(stretch);
    const sx = axis === "y" ? cross : stretch, sy = axis === "y" ? stretch : cross;
    L.style.transform = `translate3d(${s.x.value.toFixed(2)}px, ${s.y.value.toFixed(2)}px, 0) scale(${sx.toFixed(4)}, ${sy.toFixed(4)})`;
    if (!mx && !my) {
      L.style.transform = `translate3d(${s.x.target}px, ${s.y.target}px, 0)`;
      s.stop?.();
      s.stop = null;
    }
  }, "write");
}

export function useLens(nav: RefObject<HTMLElement | null>, lens: RefObject<HTMLElement | null>, target: string | null, axis: "x" | "y") {
  const state = useRef<LensState | null>(null);
  const latest = useRef({ target, axis });
  useIsoLayoutEffect(() => {
    latest.current = { target, axis };
  });

  useIsoLayoutEffect(() => {
    if (nav.current && lens.current) seat(nav.current, lens.current, target, axis, state, true);
  }, [nav, lens, target, axis]);

  useEffect(() => {
    const n = nav.current;
    if (!n) return;
    // Re-seat (no animation) when the layout changes: fonts, breakpoints, badges.
    const reseat = () => {
      if (nav.current && lens.current) seat(nav.current, lens.current, latest.current.target, latest.current.axis, state, false);
    };
    const ro = new ResizeObserver(reseat);
    ro.observe(n);
    document.fonts?.ready.then(reseat);
    // The springs live in the ref; stopping the latest one on unmount is the point.
    const springs = state;
    return () => {
      ro.disconnect();
      springs.current?.stop?.();
      if (springs.current) springs.current.stop = null;
    };
  }, [nav, lens]);
}

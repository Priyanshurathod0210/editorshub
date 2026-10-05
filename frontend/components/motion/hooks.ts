"use client";

import { useEffect, useLayoutEffect, useRef, useSyncExternalStore, type RefObject } from "react";
import { addScene, type Edge, type SceneUpdate } from "@/lib/motion/scenes";
import type { ScrollState } from "@/lib/motion/scroll";

export const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

function subscribeReduced(cb: () => void) {
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}

/** prefers-reduced-motion, live. Server render assumes motion is allowed. */
export function useReducedMotion() {
  return useSyncExternalStore(
    subscribeReduced,
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    () => false,
  );
}

/**
 * Bind a scroll scene to an element. `update` receives progress (0..1) and
 * the scroll state on every change; it may be a fresh closure every render.
 * Runs before paint on mount so the first frame is already correct.
 */
export function useScene<T extends HTMLElement>(ref: RefObject<T | null>, update: SceneUpdate, opts: { start?: Edge; end?: Edge; disabled?: boolean } = {}) {
  const fn = useRef(update);
  useIsoLayoutEffect(() => {
    fn.current = update;
  });
  const { start, end, disabled } = opts;
  const s0 = start?.el, s1 = start?.vp, e0 = end?.el, e1 = end?.vp;
  useIsoLayoutEffect(() => {
    const el = ref.current;
    if (!el || disabled) return;
    return addScene(el, {
      start: s0 === undefined ? undefined : { el: s0, vp: s1! },
      end: e0 === undefined ? undefined : { el: e0, vp: e1! },
      update: (p: number, s: ScrollState) => fn.current(p, s),
    });
  }, [ref, disabled, s0, s1, e0, e1]);
}

/** Write a scene's progress to `--p` on the element (the CSS-only case). */
export function useProgressVar<T extends HTMLElement>(ref: RefObject<T | null>, opts: { start?: Edge; end?: Edge; name?: string; disabled?: boolean } = {}) {
  const name = opts.name ?? "--p";
  useScene(ref, (p) => ref.current?.style.setProperty(name, p.toFixed(4)), opts);
}

"use client";

/**
 * Hand-rolled motion primitives for the templates (no animation library):
 * custom easing curves, a critically-damped follower, and scroll-linked
 * progress. Everything respects prefers-reduced-motion.
 */
import { useEffect, useRef, type ReactNode, type CSSProperties } from "react";
import { clamp, reducedMotion } from "./motion-utils";



/** Progress (0→1) of an element travelling through the viewport. */
export function elementProgress(el: Element) {
  const r = el.getBoundingClientRect();
  const vh = window.innerHeight;
  return clamp((vh - r.top) / (vh + r.height));
}

/**
 * Scroll-linked reveal: the element's --p custom property tracks its own
 * progress through the viewport, and CSS decides what that means (clip,
 * translate, letter-spacing…). One rAF loop for every instance on the page.
 */
const tracked = new Map<HTMLElement, string>();
const visible = new Set<HTMLElement>();
let raf = 0;
let io: IntersectionObserver | null = null;
let listening = false;
function update() {
  raf = 0;
  for (const el of visible) {
    const v = elementProgress(el).toFixed(3);
    if (tracked.get(el) !== v) {
      tracked.set(el, v);
      el.style.setProperty("--p", v);
    }
  }
}
// Only work when the page actually scrolls/resizes, and only for on-screen elements.
function schedule() {
  if (!raf) raf = requestAnimationFrame(update);
}
function ensureListeners() {
  if (listening) return;
  listening = true;
  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", schedule);
  io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      const el = e.target as HTMLElement;
      if (e.isIntersecting) visible.add(el);
      else visible.delete(el);
    }
    schedule();
  });
}

export function Scrub({ as: Tag = "div", className, style, children }: { as?: "div" | "section" | "h2" | "p" | "li" | "figure"; className?: string; style?: CSSProperties; children: ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (reducedMotion()) {
      el.style.setProperty("--p", "0.5");
      return;
    }
    ensureListeners();
    tracked.set(el, "");
    io!.observe(el);
    schedule();
    return () => {
      io?.unobserve(el);
      tracked.delete(el);
      visible.delete(el);
    };
  }, []);
  const T = Tag as "div";
  return (
    <T ref={ref as React.RefObject<HTMLDivElement>} className={className} style={{ ...style, ["--p" as string]: 0.5 }}>
      {children}
    </T>
  );
}

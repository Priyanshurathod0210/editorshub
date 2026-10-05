"use client";

import { useEffect } from "react";

/**
 * Site-wide pointer details that need no per-component code: buttons get a
 * soft light under the pointer (.btn::after reads --bx/--by). One delegated
 * listener for the whole document, mouse only, style writes coalesced to one
 * per frame.
 */
export function PointerFx() {
  useEffect(() => {
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    let raf = 0;
    let el: HTMLElement | null = null;
    let x = 0, y = 0;
    const paint = () => {
      raf = 0;
      if (!el) return;
      const r = el.getBoundingClientRect();
      el.style.setProperty("--bx", `${(((x - r.left) / r.width) * 100).toFixed(1)}%`);
      el.style.setProperty("--by", `${(((y - r.top) / r.height) * 100).toFixed(1)}%`);
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      el = (e.target as Element | null)?.closest?.(".btn") as HTMLElement | null;
      if (!el) return;
      x = e.clientX;
      y = e.clientY;
      raf ||= requestAnimationFrame(paint);
    };
    document.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      document.removeEventListener("pointermove", onMove);
      cancelAnimationFrame(raf);
    };
  }, []);
  return null;
}

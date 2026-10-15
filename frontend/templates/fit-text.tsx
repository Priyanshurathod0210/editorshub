"use client";

import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";

/**
 * Fits a display line (the editor's name in a hero) to the width it has.
 *
 * The template's CSS sets the largest size it wants. Here the line is
 * measured on one row (data-fit="one"); if it overflows, the size comes down
 * until it fits. Only when that would go below `min` (a genuinely long name)
 * does the line break between words (data-fit="wrap"), again sized so the
 * longest word fits. Templates style both states. Re-fits on resize and once
 * the web fonts have loaded. Nothing animates, so reduced motion is moot.
 *
 * minWidth 0 keeps a grid or flex parent from growing to the unfitted line.
 * Without JavaScript the CSS size and normal wrapping apply, so each
 * template also gives a rough CSS estimate from --chars (the name's length).
 */
export function FitText({ as = "h1", className, style, min = 36, label, children }: { as?: "h1" | "p" | "div"; className?: string; style?: CSSProperties; min?: number; label?: string; children: ReactNode }) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fitAt = (start: number) => {
      const cs = getComputedStyle(el);
      const pl = parseFloat(cs.paddingLeft) || 0;
      const pr = parseFloat(cs.paddingRight) || 0;
      const avail = el.clientWidth - pl - pr;
      let size = start;
      // Converges in two or three passes; fixed offsets (indents) make it non-linear.
      for (let i = 0; i < 4; i++) {
        if (avail <= 0 || el.scrollWidth <= el.clientWidth + 0.5) break;
        // Overflowing: the scroll width spans both paddings around the content.
        const used = el.scrollWidth - pl - pr;
        size = Math.max(12, (size * avail) / used - 0.5);
        el.style.fontSize = `${size}px`;
      }
      return size;
    };
    let lastW = -1;
    const fit = () => {
      const w = el.clientWidth;
      if (w === lastW) return;
      lastW = w;
      el.style.fontSize = "";
      el.dataset.fit = "one";
      const max = parseFloat(getComputedStyle(el).fontSize);
      if (fitAt(max) >= Math.min(min, max)) return;
      el.dataset.fit = "wrap";
      el.style.fontSize = "";
      fitAt(max);
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    let alive = true;
    document.fonts?.ready.then(() => {
      if (!alive) return;
      lastW = -1;
      fit();
    });
    return () => {
      alive = false;
      ro.disconnect();
    };
  }, [min, children]);

  const T = as as "h1";
  return (
    <T ref={ref as React.RefObject<HTMLHeadingElement>} className={className} style={{ minWidth: 0, ...style }} aria-label={label}>
      {children}
    </T>
  );
}

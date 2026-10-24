"use client";

import { useEffect, useRef, useState } from "react";

/**
 * The dotted flight line behind a row of cards: it runs above each card and
 * dips through the gap after it, with a ring over every card. A paper plane
 * rides it at `progress` (0 to 1), turned along the line.
 */
export function DdPath({ count, progress }: { count: number; progress: number }) {
  const svg = useRef<SVGSVGElement>(null);
  const line = useRef<SVGPathElement>(null);
  const plane = useRef<SVGGElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });

  useEffect(() => {
    const el = svg.current!;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const { w, h } = size;
  const n = Math.max(1, count);
  const step = w / n;
  const hi = 14, lo = h - 14;
  let d = "";
  const rings: [number, number][] = [];
  if (w > 0) {
    d = `M ${-step * 0.2} ${hi + 24}`;
    for (let i = 0; i < n; i++) {
      const mid = step * (i + 0.5), gap = step * (i + 1);
      rings.push([mid, hi]);
      // Over the card's top, then down through the gap and back up.
      d += ` C ${mid - step * 0.3} ${hi}, ${mid - step * 0.1} ${hi}, ${mid} ${hi}`;
      d += i % 2 === 0 ? ` S ${gap - step * 0.05} ${lo}, ${gap} ${lo * 0.62}` : ` S ${gap - step * 0.05} ${hi + 40}, ${gap} ${hi + 30}`;
    }
  }

  useEffect(() => {
    const p = line.current, g = plane.current;
    if (!p || !g || !d) return;
    const L = p.getTotalLength();
    const at = Math.min(L - 1, Math.max(0, progress * L));
    const a = p.getPointAtLength(at), b = p.getPointAtLength(Math.min(L, at + 1));
    const deg = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
    g.setAttribute("transform", `translate(${a.x} ${a.y}) rotate(${deg})`);
  }, [progress, d]);

  return (
    <svg ref={svg} className="dd-path" aria-hidden="true" width="100%" height="100%">
      {d && (
        <>
          <path ref={line} d={d} className="dd-path-l" />
          {rings.map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r="4.5" className="dd-path-r" />
          ))}
          <g ref={plane} className="dd-path-p">
            <path d="M-11 -7 12 0 -11 7 -6 0z" />
            <path d="M-6 0 12 0" />
          </g>
        </>
      )}
    </svg>
  );
}

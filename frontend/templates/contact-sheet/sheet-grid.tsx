"use client";

import Link from "next/link";
import { useRef, useState } from "react";

type Item = { id: string; href: string; title: string; meta: string; thumb: string | null; featured: boolean; n: string };

/**
 * The work as a proof sheet. A loupe follows the pointer over each frame
 * and magnifies the still under it, the way you'd check focus on a real
 * contact sheet. Featured frames carry a grease-pencil circle.
 */
export function SheetGrid({ items }: { items: Item[] }) {
  const [loupe, setLoupe] = useState<{ x: number; y: number; bg: string; bx: number; by: number; w: number; h: number } | null>(null);
  const wrap = useRef<HTMLDivElement>(null);

  return (
    <div className="cs-sheet" ref={wrap} onPointerLeave={() => setLoupe(null)}>
      {items.map((it) => (
        <Link
          key={it.id}
          href={it.href}
          className={`cs-cell ${it.featured ? "is-pick" : ""}`}
          onPointerMove={(e) => {
            if (!it.thumb || e.pointerType !== "mouse") return;
            const r = e.currentTarget.querySelector(".cs-cell-img")!.getBoundingClientRect();
            const w = wrap.current!.getBoundingClientRect();
            const x = e.clientX - r.left, y = e.clientY - r.top;
            if (x < 0 || y < 0 || x > r.width || y > r.height) return setLoupe(null);
            setLoupe({ x: e.clientX - w.left, y: e.clientY - w.top, bg: it.thumb, bx: x, by: y, w: r.width, h: r.height });
          }}
        >
          <div className="cs-cell-img" style={it.thumb ? { backgroundImage: `url(${JSON.stringify(it.thumb)})` } : undefined}>
            {!it.thumb && <span>{it.title}</span>}
            {it.featured && (
              <svg className="cs-ring" viewBox="0 0 200 140" preserveAspectRatio="none" aria-hidden="true">
                <path d="M22 76 C 18 30, 90 10, 138 16 C 188 24, 198 70, 184 100 C 168 132, 88 136, 46 120 C 14 108, 8 80, 30 60" />
              </svg>
            )}
          </div>
          <div className="cs-cell-cap">
            <span className="cs-n">{it.n}</span>
            <span className="cs-t">{it.title}</span>
            <span className="cs-m">{it.meta}</span>
          </div>
        </Link>
      ))}
      {loupe && (
        <div
          className="cs-loupe"
          aria-hidden="true"
          style={{
            left: loupe.x,
            top: loupe.y,
            backgroundImage: `url(${JSON.stringify(loupe.bg)})`,
            backgroundSize: `${loupe.w * 2.6}px ${loupe.h * 2.6}px`,
            backgroundPosition: `${-loupe.bx * 2.6 + 90}px ${-loupe.by * 2.6 + 90}px`,
          }}
        />
      )}
    </div>
  );
}

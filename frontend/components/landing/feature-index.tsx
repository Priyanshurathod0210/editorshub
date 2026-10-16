"use client";

/**
 * Everything at the desk, as an editorial index rather than a card grid.
 * Each row rises out of a mask as it scrolls in (scroll-linked, not timed),
 * carries a depth icon lit by the cursor, and on hover a soft light follows
 * the pointer across the row while the title steps in.
 */
import { useRef, type CSSProperties } from "react";
import { DepthIcon } from "@/components/icons/depth-icon";
import type { GlyphName } from "@/components/icons/glyphs";
import { useScene, useReducedMotion } from "@/components/motion/hooks";
import { range } from "@/lib/motion/math";
import { SHOP_ENABLED } from "@backend/config/features";

const ROWS: { icon: GlyphName; title: string; body: string; tag?: string }[] = [
  { icon: "watermark", title: "Burned-in watermarks", body: "Previews are re-rendered at 1080p with your own watermark line drifting across the frame and a burned-in timecode." },
  { icon: "note", title: "Notes on the frame", body: "Clients click the exact moment. Every note carries its timecode and the version it was left on." },
  { icon: "versions", title: "Versions", body: "v1, v2, v3 on one review link. Resolve notes as you fix them." },
  { icon: "invoices", title: "Invoices", body: "Issued on approval for one-off jobs, or batched from an open tab whenever you like." },
  { icon: "rupee", title: "Paid to you", body: "Clients pay into your own Razorpay account. We never hold your money and take no cut." },
  { icon: "retainer", title: "Retainers", body: "Monthly autopay, with your own rules for extra videos and unused ones." },
  { icon: "site", title: "Portfolio site", body: "Three templates with real motion, your palette and type, at your own address.", tag: "All plans" },
  { icon: "shop", title: "Shop", body: "Sell LUTs, presets and project files with instant, signed downloads.", tag: SHOP_ENABLED ? "Studio" : "Coming soon" },
];

export function FeatureIndex() {
  const list = useRef<HTMLOListElement>(null);
  const reduced = useReducedMotion();
  useScene(
    list,
    (p) => {
      const el = list.current;
      if (!el) return;
      const rows = el.children;
      for (let i = 0; i < rows.length; i++) {
        // Rows rise in a wave as the list enters: each starts a little later.
        const k = range(p, 0.02 + i * 0.035, 0.2 + i * 0.035);
        (rows[i] as HTMLElement).style.setProperty("--in", k.toFixed(3));
      }
    },
    { start: { el: 0, vp: 1 }, end: { el: 1, vp: 0.2 }, disabled: reduced },
  );

  const onMove = (e: React.PointerEvent<HTMLOListElement>) => {
    const row = (e.target as Element).closest("li") as HTMLElement | null;
    if (!row) return;
    const r = row.getBoundingClientRect();
    row.style.setProperty("--mx", `${e.clientX - r.left}px`);
    row.style.setProperty("--my", `${e.clientY - r.top}px`);
  };

  return (
    <ol ref={list} className="fi" onPointerMove={onMove}>
      {ROWS.map((r, i) => (
        <li key={r.title} className="fi-row" style={{ "--in": reduced ? 1 : 0 } as CSSProperties}>
          <span className="fi-n tabular">{String(i + 1).padStart(2, "0")}</span>
          <span className="fi-icon">
            <DepthIcon name={r.icon} size={22} plate />
          </span>
          <h3 className="fi-title">
            <span>{r.title}</span>
          </h3>
          <p className="fi-body">
            {r.body}
            {r.tag && <span className="fi-tag">{r.tag}</span>}
          </p>
        </li>
      ))}
    </ol>
  );
}

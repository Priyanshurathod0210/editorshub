"use client";

import { useEffect, useRef } from "react";
import { reducedMotion } from "../motion-utils";

export type Face = "now" | "a" | "b" | "c";

/** Each eye's centre, how far its iris may travel, in the drawing's units. */
const EYES = [
  { cx: 635, cy: 608 },
  { cx: 900, cy: 608 },
];
const REACH = { x: 26, y: 12 };

/**
 * The drawn editor (Priyanshu's own drawing). The eyes follow the cursor,
 * the lids blink now and then, and `face` swaps the mouth: "now" at rest,
 * "a" delighted, "b" unimpressed, "c" a small smile.
 */
export function DdPortrait({ face }: { face: Face }) {
  const svg = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const el = svg.current!;
    const irises = [...el.querySelectorAll<SVGGElement>(".dd-iris")];
    const lids = [...el.querySelectorAll<SVGEllipseElement>(".dd-lid")];
    if (reducedMotion()) return;
    let raf = 0, mx = 0, my = 0;
    const look = () => {
      raf = 0;
      const r = el.getBoundingClientRect();
      const k = r.width / 1536;
      irises.forEach((g, i) => {
        const e = EYES[i];
        const dx = mx - (r.left + e.cx * k), dy = my - (r.top + e.cy * k);
        const d = Math.hypot(dx, dy) || 1;
        const pull = Math.min(1, d / (r.width * 0.6));
        g.setAttribute("transform", `translate(${((dx / d) * REACH.x * pull).toFixed(1)} ${((dy / d) * REACH.y * pull).toFixed(1)})`);
      });
    };
    const move = (e: PointerEvent) => {
      mx = e.clientX;
      my = e.clientY;
      if (!raf) raf = requestAnimationFrame(look);
    };
    let timer = 0;
    const blink = () => {
      lids.forEach((l) => l.classList.add("is-shut"));
      setTimeout(() => lids.forEach((l) => l.classList.remove("is-shut")), 140);
      timer = window.setTimeout(blink, 2600 + Math.random() * 3400);
    };
    timer = window.setTimeout(blink, 1800);
    addEventListener("pointermove", move, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(timer);
      removeEventListener("pointermove", move);
    };
  }, []);

  const show = (f: Face) => ({ opacity: face === f ? 1 : 0 });

  return (
    <svg ref={svg} className="dd-face" viewBox="0 0 1536 1536" aria-hidden="true">
      <defs>
        <linearGradient id="dd-shirt" x2=".8" y2="1">
          <stop stopColor="#df8b65" />
          <stop offset="1" stopColor="#a95539" />
        </linearGradient>
        <linearGradient id="dd-skin" x2=".9" y2="1">
          <stop stopColor="#f1c49c" />
          <stop offset="1" stopColor="#cc906b" />
        </linearGradient>
      </defs>
      <path d="M305 1536v-300q20-265 325-320h276q315 55 325 320v300" fill="url(#dd-shirt)" />
      <path d="m655 920 113 117 113-117v-145H655z" fill="#c98c68" />
      <path d="m650 930 118 107-135 155-105-222zm236 0-118 107 136 155 104-222z" fill="#edac83" />
      <path d="M487 534q-25-270 260-286 310-15 315 280l-25 150H498z" fill="#353936" />
      <ellipse cx="511" cy="656" rx="57" ry="94" fill="#d69a75" />
      <ellipse cx="1025" cy="656" rx="57" ry="94" fill="#d69a75" />
      <path d="M523 502q246-45 490 0v216q-19 204-245 222-225-16-245-222z" fill="url(#dd-skin)" />
      <path d="M486 519q-2-236 253-271 258-36 329 213-205 57-292-108-72 159-290 166z" fill="#353936" />
      <path d="M560 540q70-35 137-4m142 0q70-31 137 4" fill="none" stroke="#514333" strokeWidth="19" strokeLinecap="round" />
      {EYES.map((e) => (
        <g key={e.cx}>
          <ellipse cx={e.cx} cy={e.cy} rx="55" ry="34" fill="#fffaf0" />
          <g className="dd-iris">
            <circle cx={e.cx} cy={e.cy} r="25" fill="#443d34" />
            <circle cx={e.cx - 7} cy={e.cy - 8} r="7" fill="#fff" />
          </g>
          <ellipse className="dd-lid" cx={e.cx} cy={e.cy} rx="57" ry="37" fill="#dcaa82" style={{ transformOrigin: `${e.cx}px ${e.cy}px` }} />
        </g>
      ))}
      <g fill="none" stroke="#424b49" strokeWidth="15">
        <rect x="550" y="566" width="175" height="105" rx="40" />
        <rect x="810" y="566" width="175" height="105" rx="40" />
        <path d="M725 598h85" />
      </g>
      <path d="m770 620-22 110 46 3" fill="none" stroke="#be805e" strokeWidth="12" strokeLinecap="round" />
      <g className="dd-mouth" style={show("now")}>
        <path d="M689 795q79 57 158 0" fill="none" stroke="#814e3e" strokeWidth="14" strokeLinecap="round" />
      </g>
      <g className="dd-mouth" style={show("a")}>
        <path d="M682 787q86 100 172 0" fill="#7b4337" />
        <path d="M699 799q70 25 138 0" fill="none" stroke="#fff6de" strokeWidth="19" strokeLinecap="round" />
      </g>
      <g className="dd-mouth" style={show("b")}>
        <path d="M702 806h134" stroke="#88533e" strokeWidth="13" strokeLinecap="round" />
      </g>
      <g className="dd-mouth" style={show("c")}>
        <path d="M700 805q68 35 136 0" fill="none" stroke="#88533e" strokeWidth="13" strokeLinecap="round" />
      </g>
      <path d="M507 621q-16-332 265-341 286 4 263 341" fill="none" stroke="#424b49" strokeWidth="45" />
      <rect x="465" y="588" width="80" height="172" rx="35" fill="#657775" />
      <rect x="990" y="588" width="80" height="172" rx="35" fill="#657775" />
      <path d="M651 1170v140m236-140v140" stroke="#f7cea6" strokeWidth="12" strokeLinecap="round" />
      <rect x="646" y="1368" width="244" height="76" rx="12" fill="#fff0d7" />
      <path d="m690 1390 27 16-27 16z" fill="#bd6f4d" />
      <path d="M745 1406h104" stroke="#bd6f4d" strokeWidth="9" />
    </svg>
  );
}

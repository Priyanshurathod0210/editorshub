"use client";

/**
 * Small motion pieces for the dashboard, on the shared motion engine
 * (lib/motion). Each honours prefers-reduced-motion and does no work idle.
 */
import { useEffect, useRef, useState } from "react";
import { ease } from "@/lib/motion/math";
import { ticker } from "@/lib/motion/ticker";

const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });

/**
 * A number that rolls up from zero like a counter on a deck, once, when it
 * first renders. `paise` formats as rupees. The final value is in the server
 * HTML, so it reads correctly without JavaScript and to screen readers.
 */
export function CountUp({ value, paise = false, ms = 1100 }: { value: number; paise?: boolean; ms?: number }) {
  const el = useRef<HTMLSpanElement>(null);
  const fmt = (v: number) => (paise ? inr.format(Math.round(v) / 100) : String(Math.round(v)));
  useEffect(() => {
    const node = el.current;
    if (!node || value === 0 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const final = fmt(value);
    let t0 = -1;
    const stop = ticker.add((t) => {
      if (t0 < 0) t0 = t;
      const k = Math.min(1, (t - t0) / ms);
      node.textContent = k < 1 ? fmt(value * ease.outExpo(k)) : final;
      if (k >= 1) stop();
    }, "write");
    return () => {
      stop();
      node.textContent = final;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, paise, ms]);
  return (
    <span ref={el} className="tabular">
      {fmt(value)}
    </span>
  );
}

/**
 * The overview greeting and a small Sundown dial: the record-red sun travels
 * an arc over the logo's horizon lines with the editor's actual time of day,
 * and sits below the water at night.
 */
export function SunGreeting({ name }: { name: string }) {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    const set = () => setNow(new Date());
    const first = setTimeout(set, 0);
    const t = setInterval(set, 60_000);
    return () => {
      clearTimeout(first);
      clearInterval(t);
    };
  }, []);
  const h = now ? now.getHours() + now.getMinutes() / 60 : 12;
  const greet = !now ? "Hello" : h < 5 ? "Late night" : h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : h < 21 ? "Good evening" : "Late night";
  // Day arc from 06:00 to 18:30; outside it the sun rests under the horizon.
  const k = Math.min(1, Math.max(0, (h - 6) / 12.5));
  const day = h >= 6 && h <= 18.5;
  const a = Math.PI * (1 - k);
  const cx = 60 + Math.cos(a) * 44, cy = day ? 58 - Math.sin(a) * 40 : 70;
  const date = now?.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" });
  return (
    <div className="dash-greet">
      <div>
        <p className="dash-greet-date" suppressHydrationWarning>
          {date ?? " "}
        </p>
        <h1 className="dash-greet-h">
          {greet}, <em>{name}.</em>
        </h1>
      </div>
      <svg className={`dash-dial ${now ? "is-ready" : ""}`} viewBox="0 0 120 84" aria-hidden="true">
        <path d="M16 58 A44 40 0 0 1 104 58" className="dash-dial-arc" />
        <clipPath id="dash-dial-sky">
          <rect width="120" height="58" />
        </clipPath>
        <g clipPath="url(#dash-dial-sky)">
          <circle cx={cx} cy={cy} r="8" className="dash-dial-sun" />
        </g>
        <line x1="8" x2="112" y1="63" y2="63" className="dash-dial-line" />
        <line x1="30" x2="90" y1="71" y2="71" className="dash-dial-line" />
        <line x1="48" x2="72" y1="79" y2="79" className="dash-dial-line" />
      </svg>
    </div>
  );
}

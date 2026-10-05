"use client";

/**
 * Small motion pieces for the dashboard. All hand-rolled on the shared
 * template motion maths; every one honours prefers-reduced-motion and does
 * no work while idle.
 */
import { useEffect, useRef, useState } from "react";
import { ease, reducedMotion } from "@/templates/motion-utils";

/** A thin sun-coloured line that tracks how far down the page you are. */
export function ScrollProgress() {
  const bar = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      bar.current?.style.setProperty("--p", max > 0 ? String(Math.min(1, window.scrollY / max)) : "0");
    };
    const on = () => (raf ||= requestAnimationFrame(update));
    update();
    window.addEventListener("scroll", on, { passive: true });
    window.addEventListener("resize", on);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", on);
      window.removeEventListener("resize", on);
    };
  }, []);
  return <span ref={bar} className="dash-progress" aria-hidden="true" />;
}

/** The viewer's local time, written like timecode (HH:MM:SS), ticking once a second. */
export function TimecodeClock() {
  const el = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const set = () => {
      const d = new Date();
      if (el.current) el.current.textContent = [d.getHours(), d.getMinutes(), d.getSeconds()].map((n) => String(n).padStart(2, "0")).join(":");
    };
    set();
    const t = setInterval(set, 1000);
    return () => clearInterval(t);
  }, []);
  return (
    <span ref={el} className="tabular">
      --:--:--
    </span>
  );
}

const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });

/**
 * A number that rolls up from zero like a counter on a deck, once, when it
 * first renders. `paise` formats as rupees.
 */
export function CountUp({ value, paise = false, ms = 1100 }: { value: number; paise?: boolean; ms?: number }) {
  const el = useRef<HTMLSpanElement>(null);
  const fmt = (v: number) => (paise ? inr.format(Math.round(v) / 100) : String(Math.round(v)));
  useEffect(() => {
    if (reducedMotion() || value === 0) return;
    let raf = 0;
    const t0 = performance.now();
    const tick = (ts: number) => {
      const k = Math.min(1, (ts - t0) / ms);
      if (el.current) el.current.textContent = fmt(value * ease.outExpo(k));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, paise, ms]);
  return (
    <span ref={el} className="tabular">
      {fmt(value)}
    </span>
  );
}

/**
 * The overview greeting and a small Sundown dial: the sun travels an arc over
 * the logo's horizon lines according to the editor's actual time of day, and
 * sits below the water at night.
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
  return (
    <div className="dash-greet">
      <h1 className="dash-greet-h">
        {greet}, <em>{name}.</em>
      </h1>
      <svg className={`dash-dial ${now ? "is-ready" : ""}`} viewBox="0 0 120 84" aria-hidden="true">
        <path d="M16 58 A44 40 0 0 1 104 58" className="dash-dial-arc" />
        <clipPath id="dash-dial-sky">
          <rect width="120" height="58" />
        </clipPath>
        <g clipPath="url(#dash-dial-sky)">
          <circle cx={cx} cy={cy} r="9" className="dash-dial-sun" />
        </g>
        <line x1="8" x2="112" y1="62" y2="62" className="dash-dial-line" />
        <line x1="30" x2="90" y1="70" y2="70" className="dash-dial-line" />
        <line x1="48" x2="72" y1="78" y2="78" className="dash-dial-line" />
      </svg>
    </div>
  );
}

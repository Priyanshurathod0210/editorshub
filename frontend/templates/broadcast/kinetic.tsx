"use client";

import Link from "next/link";
import { Fragment, useEffect, useRef, useState } from "react";
import { follower, reducedMotion, visibleLoop } from "../motion-utils";

const GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#&*+";

/** Split-flap board: each letter flips through glyphs before it settles. */
export function SplitFlap({ text, className }: { text: string; className?: string }) {
  const [shown, setShown] = useState(text);
  useEffect(() => {
    if (reducedMotion()) return;
    const target = text.toUpperCase();
    const settle = target.split("").map((_, i) => 14 + i * 3 + Math.floor(Math.random() * 6));
    let tick = 0;
    const id = setInterval(() => {
      tick++;
      setShown(target.split("").map((ch, i) => (ch === " " || tick >= settle[i] ? ch : GLYPHS[Math.floor(Math.random() * GLYPHS.length)])).join(""));
      if (tick > Math.max(...settle)) clearInterval(id);
    }, 45);
    return () => clearInterval(id);
  }, [text]);
  // Cells are grouped by word so a long name breaks between words, never inside one.
  const cells = shown.split("");
  const words: { start: number; len: number }[] = [];
  text.split(" ").reduce((at, w) => (words.push({ start: at, len: w.length }), at + w.length + 1), 0);
  return (
    <span className={className} aria-label={text}>
      {words.map((w, wi) => (
        <Fragment key={wi}>
          {wi > 0 && <span className="bc-sp" aria-hidden="true" />}
          <span className="bc-word" aria-hidden="true">
            {cells.slice(w.start, w.start + w.len).map((ch, i) => (
              <span key={i} className="bc-flap">
                {ch}
              </span>
            ))}
          </span>
        </Fragment>
      ))}
    </span>
  );
}

/** Ticker whose speed (and direction) follows the reader's scroll velocity. */
export function Ticker({ items }: { items: string[] }) {
  const track = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = track.current;
    if (!el || reducedMotion()) return;
    let x = 0, lastY = window.scrollY, last = performance.now();
    const speed = follower(60, 30);
    const loop = (t: number) => {
      const dt = Math.min(0.05, (t - last) / 1000);
      last = t;
      const vy = (window.scrollY - lastY) / Math.max(dt, 0.001);
      lastY = window.scrollY;
      speed.set(60 + Math.max(-900, Math.min(900, vy)) * 0.6);
      x -= speed.step(dt) * dt;
      const half = el.scrollWidth / 2;
      if (x < -half) x += half;
      if (x > 0) x -= half;
      el.style.transform = `translate3d(${x}px,0,0)`;
    };
    return visibleLoop(el.parentElement!, (t) => { if (t - last > 1000) { last = t; lastY = window.scrollY; } loop(t); });
  }, []);
  const list = items.length ? items : ["Showreel", "Commercials", "Music videos", "Documentary"];
  return (
    <div className="bc-ticker" aria-hidden="true">
      <div className="bc-ticker-track" ref={track}>
        {[...list, ...list, ...list, ...list].map((t, i) => (
          <span key={i}>
            {t} <b>●</b>
          </span>
        ))}
      </div>
    </div>
  );
}

/** Live clock in the studio's timezone. */
export function OnAirClock() {
  const [t, setT] = useState("");
  useEffect(() => {
    const f = () => setT(new Date().toLocaleTimeString("en-GB", { timeZone: "Asia/Kolkata", hour12: false }));
    f();
    const id = setInterval(f, 1000);
    return () => clearInterval(id);
  }, []);
  return <span className="bc-clock">{t || "--:--:--"} IST</span>;
}

type Row = { id: string; href: string; title: string; client: string; type: string; year: string; thumb: string | null };

/** The work index as a broadcast rundown with a live monitor beside it. */
export function Rundown({ rows }: { rows: Row[] }) {
  const [i, setI] = useState(0);
  const cur = rows[i];
  return (
    <div className="bc-rundown">
      <table>
        <thead>
          <tr>
            <th>Slot</th>
            <th>Item</th>
            <th className="bc-hide-sm">Client</th>
            <th className="bc-hide-sm">Type</th>
            <th>Yr</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, idx) => (
            <tr key={r.id} className={idx === i ? "is-live" : ""} onPointerEnter={() => setI(idx)}>
              <td className="bc-slot">{String(idx + 1).padStart(2, "0")}</td>
              <td>
                <Link href={r.href} onFocus={() => setI(idx)}>
                  {r.title}
                </Link>
              </td>
              <td className="bc-hide-sm">{r.client}</td>
              <td className="bc-hide-sm">{r.type}</td>
              <td>{r.year}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="bc-monitor" aria-hidden="true">
        <div className="bc-monitor-screen" key={cur?.id}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {cur?.thumb ? <img src={cur.thumb} alt="" /> : <div className="bc-bars-sm" />}
        </div>
        <p>
          <span className="bc-live-dot" /> PGM · {cur?.title}
        </p>
      </div>
    </div>
  );
}

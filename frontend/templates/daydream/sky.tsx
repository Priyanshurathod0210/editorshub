"use client";

import { useEffect, useRef } from "react";
import { reducedMotion, seeded, visibleLoop } from "../motion-utils";
import { PAPER_PLANE, SKY } from "./scene";

type Seed = { x: number; y: number; r: number; v: number; sway: number; ph: number; a: number };

/**
 * The sky behind the desk: the painted sky, a slow drift of dandelion seeds
 * on a canvas, and one paper plane gliding across now and then. Everything
 * runs only while the sky is on screen; with reduced motion it is a still.
 */
export function DdSky() {
  const box = useRef<HTMLDivElement>(null);
  const cv = useRef<HTMLCanvasElement>(null);
  const plane = useRef<HTMLImageElement>(null);

  useEffect(() => {
    const el = box.current!, c = cv.current!, pl = plane.current!;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    const rnd = seeded("daydream-sky");
    let W = 0, H = 0, dpr = 1;
    let seeds: Seed[] = [];
    const fit = () => {
      dpr = Math.min(2, devicePixelRatio || 1);
      W = el.clientWidth;
      H = el.clientHeight;
      c.width = Math.round(W * dpr);
      c.height = Math.round(H * dpr);
      const n = Math.round(Math.min(46, (W * H) / 36000));
      seeds = Array.from({ length: n }, () => ({ x: rnd() * W, y: rnd() * H, r: 0.8 + rnd() * 1.8, v: 6 + rnd() * 14, sway: 6 + rnd() * 16, ph: rnd() * Math.PI * 2, a: 0.25 + rnd() * 0.5 }));
    };
    const draw = (t: number) => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      for (const s of seeds) {
        const x = s.x + Math.sin(t / 1600 + s.ph) * s.sway;
        // A seed is a dot with a few hairs, lit from above.
        ctx.globalAlpha = s.a;
        ctx.fillStyle = "#fffaf3";
        ctx.beginPath();
        ctx.arc(x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#fffaf3";
        ctx.lineWidth = 0.6;
        ctx.beginPath();
        for (let k = 0; k < 5; k++) {
          const a = -Math.PI / 2 + (k - 2) * 0.42 + Math.sin(t / 900 + s.ph) * 0.1;
          ctx.moveTo(x, s.y);
          ctx.lineTo(x + Math.cos(a) * s.r * 3.4, s.y + Math.sin(a) * s.r * 3.4);
        }
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    if (reducedMotion()) {
      draw(0);
      return () => ro.disconnect();
    }
    let last = 0, flight = -1;
    const stop = visibleLoop(el, (t) => {
      const dt = Math.min(0.05, (t - last) / 1000 || 0.016);
      last = t;
      for (const s of seeds) {
        s.y -= s.v * dt;
        if (s.y < -10) {
          s.y = H + 10;
          s.x = rnd() * W;
        }
      }
      draw(t);
      // A plane crosses every 14 seconds or so, on a soft arc.
      const cycle = (t / 14000) % 1;
      const p = cycle / 0.42;
      if (p <= 1) {
        if (flight < 0) flight = rnd();
        const y = H * (0.18 + flight * 0.2) - Math.sin(p * Math.PI) * H * 0.08;
        const x = -80 + p * (W + 160);
        const tilt = Math.cos(p * Math.PI) * -8;
        pl.style.transform = `translate3d(${x}px,${y}px,0) rotate(${tilt}deg)`;
        pl.style.opacity = String(Math.min(1, Math.sin(p * Math.PI) * 3));
      } else if (flight >= 0) {
        flight = -1;
        pl.style.opacity = "0";
      }
    });
    return () => {
      stop();
      ro.disconnect();
    };
  }, []);

  return (
    <div ref={box} className="dd-sky" aria-hidden="true">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="dd-sky-img" src={SKY} alt="" />
      <canvas ref={cv} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img ref={plane} className="dd-sky-plane" src={PAPER_PLANE} alt="" />
    </div>
  );
}

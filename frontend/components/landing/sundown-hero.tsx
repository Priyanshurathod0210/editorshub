"use client";

import { useEffect, useRef } from "react";
import { clamp, follower, reducedMotion, seeded, visibleLoop } from "@/templates/motion-utils";

/**
 * The landing hero: the Sundown mark, drawn live. A half sun sits on the
 * horizon and its reflection breaks into rounded strokes on the water, the
 * first three of which are the logo's own lines. Scrolling sets the sun,
 * the pointer moves the light across the water, and the clock in the corner
 * is the viewer's actual time of day written as timecode.
 */
export function SundownHero() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const clock = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const c = canvas.current!;
    const ctx = c.getContext("2d")!;
    const still = reducedMotion();
    let w = 0, h = 0, dpr = 1;
    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = c.clientWidth;
      h = c.clientHeight;
      c.width = Math.round(w * dpr);
      c.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    const sink = follower(0, 70);
    const lean = follower(0, 26);
    const onMove = (e: PointerEvent) => lean.set(e.clientX / Math.max(1, w) - 0.5);
    window.addEventListener("pointermove", onMove, { passive: true });

    // Per-row water noise, fixed so the reflection doesn't shimmer randomly.
    const ROWS = 15;
    const rows = Array.from({ length: ROWS }, (_, i) => {
      const r = seeded(`row${i}`);
      return { phase: r() * 6.28, speed: 0.5 + r() * 0.9, split: r(), drift: r() * 2 - 1, dashes: Array.from({ length: 5 }, () => [r(), 0.04 + r() * 0.12]) };
    });
    // The logo's three lines at rest, as fractions of the sun's diameter (56 : 34 : 14 over a 39 sun).
    const LOGO = [56 / 39, 34 / 39, 14 / 39];

    let last = performance.now();
    let t = 0;

    const draw = (ts: number) => {
      const dt = Math.min(0.05, (ts - last) / 1000);
      last = ts;
      if (!still) t += dt;
      const heroH = h || 1;
      sink.set(clamp(window.scrollY / heroH));
      const p = still ? sink.get() : sink.step(dt);
      const lx = still ? 0 : lean.step(dt);

      const horizon = Math.round(h * (w < 760 ? 0.4 : 0.6));
      const R = Math.min(w * 0.17, h * 0.3);
      const cx = w * (w < 760 ? 0.66 : 0.765) + lx * 40;
      const sunY = horizon + R * 0.06 + p * R * 1.08; // centre of the disc; it sinks as you scroll

      // Sky: night above, a dusk band that cools as the sun goes.
      const sky = ctx.createLinearGradient(0, 0, 0, horizon);
      sky.addColorStop(0, "#0d0c0b");
      sky.addColorStop(0.55, "#120f0d");
      sky.addColorStop(1, mix("#3b1b0f", "#1a1210", p));
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, horizon);
      ctx.fillStyle = "#0d0c0b";
      ctx.fillRect(0, horizon, w, h - horizon);

      // Glow
      const glowR = R * (3.1 - p * 1.3);
      const g = ctx.createRadialGradient(cx, horizon, 0, cx, horizon, glowR);
      g.addColorStop(0, `rgba(255,90,31,${0.34 * (1 - p * 0.75)})`);
      g.addColorStop(0.45, `rgba(232,64,42,${0.1 * (1 - p * 0.6)})`);
      g.addColorStop(1, "rgba(13,12,11,0)");
      ctx.fillStyle = g;
      ctx.fillRect(cx - glowR, horizon - glowR, glowR * 2, glowR * 2);

      // Sun: the half disc above the horizon.
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, w, horizon - 1);
      ctx.clip();
      const sun = ctx.createLinearGradient(0, sunY - R, 0, sunY);
      sun.addColorStop(0, mix("#ffb36b", "#ff7a3a", p));
      sun.addColorStop(0.6, mix("#ff5a1f", "#e8402a", p));
      sun.addColorStop(1, mix("#e8402a", "#a8240f", p));
      ctx.fillStyle = sun;
      ctx.beginPath();
      ctx.arc(cx, sunY, R, Math.PI, 0);
      ctx.fill();
      ctx.restore();

      // Water: rounded strokes, perspective-spaced, sun-lit near the centre.
      const visible = clamp(1 - (sunY - R - horizon) / R + 0.0001, 0, 1); // how much sun is still above water
      const spread = R * 2;
      for (let i = 0; i < ROWS; i++) {
        const row = rows[i];
        const k = i / (ROWS - 1);
        const y = horizon + 14 + Math.pow(i, 1.38) * (h - horizon - 30) / Math.pow(ROWS - 1, 1.38);
        const lw = 2.5 + k * 5.5;
        const wave = still ? 0 : Math.sin(t * row.speed + row.phase + lx * 3) * 0.5 + 0.5;
        ctx.lineCap = "round";

        // ambient water: faint long dashes drifting sideways
        ctx.strokeStyle = `rgba(244,239,230,${0.035 + k * 0.035})`;
        ctx.lineWidth = lw * 0.55;
        for (const [o, len] of row.dashes) {
          const dx = ((o + t * 0.006 * (row.drift + 0.3)) % 1) * (w + 200) - 100;
          ctx.beginPath();
          ctx.moveTo(dx, y);
          ctx.lineTo(dx + len * w * 0.6, y);
          ctx.stroke();
        }

        // reflection
        const base = i < 3 ? LOGO[i] : (1 - k) * 0.95 + 0.1;
        const width = spread * 0.5 * base * (0.86 + wave * 0.24) * (0.35 + 0.65 * visible) * (1 - p * 0.35);
        if (width < 2) continue;
        const a = (i < 3 ? 0.95 : 0.75 - k * 0.55) * (0.35 + 0.65 * visible);
        ctx.strokeStyle = i < 3 ? `rgba(255,${Math.round(110 - i * 18 - p * 30)},${Math.round(50 - i * 6)},${a})` : `rgba(232,64,42,${a})`;
        ctx.lineWidth = lw;
        const off = still ? 0 : Math.sin(t * 0.7 + row.phase) * R * 0.05 * k;
        const x0 = cx - width + off, x1 = cx + width + off;
        if (i >= 3 && row.split > 0.45) {
          // broken water: the stroke splits with a moving gap
          const gx = x0 + (x1 - x0) * (0.3 + 0.4 * (Math.sin(t * 0.9 + row.phase) * 0.5 + 0.5));
          const gap = lw * 2.2;
          seg(ctx, x0, gx - gap, y);
          seg(ctx, gx + gap, x1, y);
        } else seg(ctx, x0, x1, y);
      }

      if (clock.current) clock.current.textContent = timeOfDay();
    };

    const stop = visibleLoop(c, (ts) => {
      if (ts - last > 1000) last = ts;
      draw(ts);
    });
    return () => {
      stop();
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onMove);
    };
  }, []);

  return (
    <div className="lp-hero-canvas" aria-hidden="true">
      <canvas ref={canvas} />
      <div className="lp-hud">
        <span className="lp-hud-k">
          <i className="lp-rec" /> REC
        </span>
        <span ref={clock} className="lp-clock">
          00:00:00:00
        </span>
      </div>
    </div>
  );
}

function seg(ctx: CanvasRenderingContext2D, a: number, b: number, y: number) {
  if (b - a < 1) return;
  ctx.beginPath();
  ctx.moveTo(a, y);
  ctx.lineTo(b, y);
  ctx.stroke();
}

function mix(a: string, b: string, t: number) {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const ch = (s: number) => Math.round(((pa >> s) & 255) + ((((pb >> s) & 255) - ((pa >> s) & 255)) * clamp(t)));
  return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
}

/** The viewer's wall clock as 24 fps timecode. */
function timeOfDay() {
  const d = new Date();
  const fr = Math.floor((d.getMilliseconds() / 1000) * 24);
  return [d.getHours(), d.getMinutes(), d.getSeconds(), fr].map((n) => String(n).padStart(2, "0")).join(":");
}

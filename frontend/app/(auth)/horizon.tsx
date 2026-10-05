"use client";

/**
 * The picture beside the sign-in forms: the Sundown mark as a landscape.
 *
 * A half sun sits on the horizon and breathes, sinking a little and rising
 * again over 36 s. Below it the water: hairlines spaced in perspective, with
 * the mark's three strokes lying on it. The cursor's light (lib/motion/pointer)
 * moves the sun's reflection: the warm column and the slivers on each line
 * slide toward it, and the sun itself leans a few pixels the same way.
 *
 * Canvas 2D, drawn in the write phase of the shared ticker and only while the
 * panel is on screen. Colours are read from tokens on the canvas (auth.css).
 * Reduced motion gets one still frame with the light at rest.
 */
import { useEffect, useRef } from "react";
import { getLight, getPointer } from "@/lib/motion/pointer";
import { ticker } from "@/lib/motion/ticker";
import { SUNDOWN } from "@/components/wordmark";

type RGB = [number, number, number];

function rgb(value: string): RGB | null {
  const m = /^#([0-9a-f]{6})$/i.exec(value.trim());
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const rgba = (c: RGB, a: number) => `rgba(${c[0]},${c[1]},${c[2]},${a.toFixed(3)})`;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

// The mark's geometry, in its 64-unit box: the sun's diameter and baseline,
// and each stroke's length and drop below the baseline.
const SUN_D = 39;
const BASE = 33.5;
const STROKES = SUNDOWN.lines.map((l) => ({ len: l.x2 - l.x1, drop: l.y - BASE }));
const WATER = 24;
const BREATH = 36;

export function Horizon() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const cv = ref.current;
    const ctx = cv?.getContext("2d");
    if (!cv || !ctx) return;
    const css = getComputedStyle(cv);
    const sun = rgb(css.getPropertyValue("--h-sun"));
    const rec = rgb(css.getPropertyValue("--h-rec"));
    const ink = rgb(css.getPropertyValue("--h-ink"));
    if (!sun || !rec || !ink) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let W = 0, H = 0, left = 0, top = 0;
    let lx = 0, ly = 0, lit = false;

    const fit = () => {
      const r = cv.getBoundingClientRect();
      left = r.left;
      top = r.top;
      W = r.width;
      H = r.height;
      const d = Math.min(2, window.devicePixelRatio || 1);
      cv.width = Math.max(1, Math.round(W * d));
      cv.height = Math.max(1, Math.round(H * d));
      ctx.setTransform(d, 0, 0, d, 0, 0);
    };

    const draw = (ms: number) => {
      if (!W || !H) return;
      const t = ms / 1000;
      const hy = Math.round(H * 0.52) + 0.5;
      const R = Math.min(W * 0.21, H * 0.19);
      const k = (2 * R) / SUN_D;
      // The cursor's light, relative to the panel. Without a mouse on the
      // page the reflection rests straight under the sun.
      const p = getPointer().state;
      const here = lit && p.inside && p.fine;
      const px = here ? lx - left : W / 2;
      const py = here ? ly - top : hy - H * 0.3;
      const cx = W / 2 + clamp(px - W / 2, -W, W) * 0.025;
      const swell = reduced ? 0.35 : 0.5 - 0.5 * Math.cos((t / BREATH) * Math.PI * 2);
      const sy = hy + R * 0.16 * swell;
      const rx = cx + clamp(px - cx, -R * 1.8, R * 1.8) * 0.6;
      const lift = clamp(1 - Math.abs(py - hy) / (H * 1.1), 0.45, 1);
      const fade = (y: number) => 1 - 0.85 * clamp((y / H - 0.7) / 0.3, 0, 1);

      ctx.clearRect(0, 0, W, H);

      // Sky: a low warm glow around the sun, strongest at the horizon.
      const glow = ctx.createRadialGradient(cx, hy, R * 0.3, cx, hy, R * 3.4);
      glow.addColorStop(0, rgba(sun, 0.2 + 0.06 * (1 - swell)));
      glow.addColorStop(0.4, rgba(rec, 0.07));
      glow.addColorStop(1, rgba(rec, 0));
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, W, hy);

      // The sun: ink above, warming toward the horizon, cut by the horizon.
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, W, hy - 0.5);
      ctx.clip();
      const disc = ctx.createLinearGradient(0, sy - R, 0, hy);
      disc.addColorStop(0, rgba(ink, 1));
      disc.addColorStop(0.62, rgba(ink, 0.95));
      disc.addColorStop(1, rgba(sun, 1));
      ctx.fillStyle = disc;
      ctx.beginPath();
      ctx.arc(cx, sy, R, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // The sun on the water: a soft column of warm light under it, leaning
      // toward the cursor.
      ctx.save();
      ctx.translate(rx, hy);
      ctx.scale(0.55, 1.7);
      const col = ctx.createRadialGradient(0, 0, 0, 0, 0, R * 1.5);
      col.addColorStop(0, rgba(sun, 0.16 * lift));
      col.addColorStop(1, rgba(sun, 0));
      ctx.fillStyle = col;
      ctx.fillRect(-R * 1.6, 0, R * 3.2, R * 1.6);
      ctx.restore();

      // Horizon.
      const line = ctx.createLinearGradient(0, 0, W, 0);
      line.addColorStop(0, rgba(ink, 0));
      line.addColorStop(0.5, rgba(ink, 0.32));
      line.addColorStop(1, rgba(ink, 0));
      ctx.fillStyle = line;
      ctx.fillRect(0, hy - 0.5, W, 1);

      // Water: hairlines in perspective, each catching a sliver of the sun.
      for (let i = 0; i < WATER; i++) {
        const u = (i + 1) / WATER;
        const y = Math.round(hy + (H - hy) * Math.pow(u, 1.8)) + 0.5;
        if (y > H) break;
        const f = fade(y);
        ctx.fillStyle = rgba(ink, (0.03 + 0.05 * u) * f);
        ctx.fillRect(0, y - 0.5, W, 1);
        const shimmer = reduced ? 1 : 0.72 + 0.28 * Math.sin(t * 1.15 + i * 1.9);
        const half = R * (0.12 + 0.95 * u) * shimmer;
        const g = ctx.createLinearGradient(rx - half, 0, rx + half, 0);
        const a = (0.6 - 0.35 * u) * lift * f;
        g.addColorStop(0, rgba(sun, 0));
        g.addColorStop(0.5, rgba(sun, a));
        g.addColorStop(1, rgba(sun, 0));
        ctx.fillStyle = g;
        ctx.fillRect(rx - half, y - 0.5, half * 2, 1 + u);
      }

      // The mark's three strokes, lying on the water, lit where the
      // reflection crosses them.
      ctx.lineCap = "round";
      ctx.lineWidth = Math.max(2, k * 0.5);
      STROKES.forEach((st, i) => {
        const y = hy + st.drop * k * 0.62;
        const half = (st.len * k) / 2;
        const g = ctx.createLinearGradient(cx - half, 0, cx + half, 0);
        const at = clamp((rx - (cx - half)) / (2 * half), 0.02, 0.98);
        g.addColorStop(0, rgba(ink, 0.32));
        g.addColorStop(at, rgba(ink, 0.92 - i * 0.12));
        g.addColorStop(1, rgba(ink, 0.32));
        ctx.strokeStyle = g;
        ctx.beginPath();
        ctx.moveTo(cx - half, y);
        ctx.lineTo(cx + half, y);
        ctx.stroke();
      });
    };

    fit();
    const offLight = getLight().add({
      el: cv,
      shade(r, x, y) {
        left = r.left;
        top = r.top;
        lx = x;
        ly = y;
        lit = true;
        if (reduced) draw(0);
      },
    });

    let stop: (() => void) | null = null;
    const run = (on: boolean) => {
      if (reduced) return;
      if (on && !stop) stop = ticker.add((ms) => draw(ms), "write");
      if (!on && stop) {
        stop();
        stop = null;
      }
    };
    const io = new IntersectionObserver(([e]) => run(e.isIntersecting));
    io.observe(cv);
    const ro = new ResizeObserver(() => {
      fit();
      draw(performance.now());
    });
    ro.observe(cv);
    draw(performance.now());

    return () => {
      offLight();
      run(false);
      io.disconnect();
      ro.disconnect();
    };
  }, []);

  return <canvas ref={ref} className="au-horizon" aria-hidden="true" />;
}

"use client";

/**
 * The picture beside the sign-in forms: a lens, drawn in characters, looking
 * back at you through a camera's viewfinder.
 *
 * The iris opens as the cursor comes toward it and stops down as it leaves
 * (f/1.4 to f/16; the f-number in the corner follows), the focus ring turns
 * with it, and the glass and the ring catch the page light (lib/motion/pointer)
 * the way the platform's glass and icons do. Without a mouse the iris breathes
 * slowly. The geometry is in lib/ascii/lens.ts.
 *
 * Canvas 2D: each layer of characters is drawn a row at a time (a few dozen
 * fillText calls a frame), at 30 fps, in the write phase of the shared ticker,
 * and only while the panel is on screen. Reduced motion gets one still frame.
 */
import { useEffect, useRef } from "react";
import { getLight, getPointer } from "@/lib/motion/pointer";
import { ticker } from "@/lib/motion/ticker";
import { Spring, clamp, lerp, range } from "@/lib/motion/math";
import { LENS, OPEN, SHUT, fNumber, glyph, hash2, shadeLens, stopLabel } from "@/lib/ascii/lens";

// Engraved on the name ring, along its top and bottom.
const ENGRAVING = ["DAILIE  CINE  50mm", "1:1.4  Ø67"];
const FPS = 24;
const FRAME_MS = 1000 / 30;

const pad = (n: number) => String(n).padStart(2, "0");
function timecode(frames: number) {
  const f = frames % FPS;
  const s = Math.floor(frames / FPS);
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}:${pad(f)}`;
}

export function Aperture() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const tc = useRef<HTMLSpanElement>(null);
  const stop = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const cv = canvas.current;
    const ctx = cv?.getContext("2d");
    if (!cv || !ctx) return;
    const css = getComputedStyle(cv);
    const ink = css.getPropertyValue("--a-ink").trim() || "#f2f2f3";
    const rec = css.getPropertyValue("--a-rec").trim() || "#ff3b30";
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // Grid and lens geometry, from the panel's size and the mono font.
    let W = 0, H = 0, cw = 7, ch = 15, cols = 0, rows = 0, ox = 0, oy = 0;
    let cx = 0, cy = 0, R = 0;
    // Engraving: row -> { first column, text }.
    let engraved = new Map<number, { col: number; text: string; top: boolean }>();
    let rowB: string[] = [], rowD: string[] = [], rowR: string[] = [];

    // Where the page light is, relative to the panel.
    let lx = 0, ly = 0, lit = false;
    const aperture = new Spring(lerp(SHUT, OPEN, 0.5), { stiffness: 36, ratio: 0.82, precision: 0.0005 });
    const t0 = performance.now();
    let shownTc = "", shownStop = "";

    const fit = () => {
      const r = cv.getBoundingClientRect();
      W = r.width;
      H = r.height;
      if (!W || !H) return;
      const d = Math.min(2, window.devicePixelRatio || 1);
      cv.width = Math.max(1, Math.round(W * d));
      cv.height = Math.max(1, Math.round(H * d));
      ctx.setTransform(d, 0, 0, d, 0, 0);
      const size = W < 620 ? 10.5 : 12;
      ctx.font = `500 ${size}px ${css.fontFamily}`;
      ctx.textBaseline = "top";
      cw = ctx.measureText("M").width || size * 0.6;
      ch = Math.round(size * 1.3);
      cols = Math.floor(W / cw);
      rows = Math.floor(H / ch);
      ox = (W - cols * cw) / 2;
      oy = (H - rows * ch) / 2;
      R = Math.min(W * 0.36, H * 0.31);
      cx = W / 2;
      cy = H * 0.43;
      // The type sits on the ring's top and bottom rows, centred, where the
      // circle is flat enough over the width of the words to stay on one row.
      const rt = R * LENS.text;
      engraved = new Map();
      ENGRAVING.forEach((text, i) => {
        const top = i === 0;
        const row = Math.floor((cy + (top ? -rt : rt) - oy) / ch);
        const col = Math.round((cx - ox) / cw - text.length / 2);
        engraved.set(row, { col, text, top });
      });
      rowB = new Array(cols);
      rowD = new Array(cols);
      rowR = new Array(cols);
      if (!lit) {
        lx = W * -0.1;
        ly = H * -0.2;
      }
    };

    const paint = (ms: number) => {
      if (!cols || !rows) return;
      const t = (ms - t0) / 1000;
      const a = aperture.value;
      const vx = clamp((lx - cx) / R, -2.5, 2.5), vy = clamp((ly - cy) / R, -2.5, 2.5);
      const frame = {
        R,
        aperture: a,
        iris: 0.3 + (OPEN - a) * 1.15,
        ring: (OPEN - a) * 7 + (reduced ? 0 : t * 0.04),
        light: { x: vx, y: vy },
        shift: { x: clamp(vx, -1, 1) * R * 0.03, y: clamp(vy, -1, 1) * R * 0.03 },
      };
      const top = R + ch;

      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = ink;
      const bright: string[] = [], dim: string[] = [], red: (string | null)[] = [];

      for (let row = 0; row < rows; row++) {
        const y = oy + (row + 0.5) * ch;
        const dy = y - cy;
        const inLensRows = Math.abs(dy) <= top;
        const engraving = engraved.get(row);
        const engravingLit = !!engraving && (engraving.top ? vy < -0.25 : vy > 0.25);
        // Dust thins out under the corner type and the headline.
        const room = 1 - range(y / H, 0.66, 0.8);
        let anyB = false, anyD = false, anyR = false;
        for (let col = 0; col < cols; col++) {
          const x = ox + (col + 0.5) * cw;
          const dx = x - cx;
          let b = " ", dm = " ", rd = " ";
          const words = engraving && col >= engraving.col && col < engraving.col + engraving.text.length ? engraving.text[col - engraving.col] : undefined;
          if (words !== undefined) {
            // The name ring's type, lit when its side of the lens faces the light.
            if (words !== " ") {
              if (engravingLit) b = words;
              else dm = words;
            }
          } else if (inLensRows && dx * dx + dy * dy <= R * R) {
            const k = shadeLens(dx, dy, frame, ch);
            if (k.red) rd = "@";
            else if (k.bright >= 0.16 && k.bright >= k.dim) b = k.cb ?? glyph(k.bright);
            else if (k.dim > 0.06) dm = k.cd ?? glyph(k.dim);
          } else if (room > 0) {
            // Dust in the dark around the lens; more of it where the light is.
            const h = hash2(col, row);
            const near = Math.exp(-((x - lx) ** 2 + (y - ly) ** 2) / (2 * 150 * 150));
            if (h < (0.03 + near * 0.2) * room) {
              const phase = reduced ? 0.25 : (h * 997 + t * (0.12 + h * 3)) % 1;
              if (phase < 0.55) dm = h < 0.008 ? ":" : ".";
            }
          }
          rowB[col] = b;
          rowD[col] = dm;
          rowR[col] = rd;
          if (b !== " ") anyB = true;
          if (dm !== " ") anyD = true;
          if (rd !== " ") anyR = true;
        }
        bright.push(anyB ? rowB.join("") : "");
        dim.push(anyD ? rowD.join("") : "");
        red.push(anyR ? rowR.join("") : null);
      }

      ctx.globalAlpha = 0.36;
      dim.forEach((s, row) => s && ctx.fillText(s, ox, oy + row * ch));
      ctx.globalAlpha = 0.94;
      bright.forEach((s, row) => s && ctx.fillText(s, ox, oy + row * ch));
      ctx.globalAlpha = 1;
      ctx.fillStyle = rec;
      red.forEach((s, row) => s && ctx.fillText(s, ox, oy + row * ch));

      // The viewfinder's readouts.
      const code = timecode(reduced ? 0 : Math.floor(((ms - t0) / 1000) * FPS));
      if (code !== shownTc && tc.current) tc.current.textContent = shownTc = code;
      const label = stopLabel(fNumber(a));
      if (label !== shownStop && stop.current) stop.current.textContent = shownStop = label;
    };

    // The iris follows how close the light (the cursor, on a mouse) is to the lens.
    const aim = (t: number) => {
      const p = getPointer().state;
      if (p.inside && p.fine && lit) {
        const near = Math.hypot(lx - cx, ly - cy) / R;
        aperture.set(lerp(OPEN, SHUT, range(near, 0.55, 2.6)));
      } else {
        aperture.set(lerp(0.66, 0.36, 0.5 - 0.5 * Math.cos((t / 16) * Math.PI * 2)));
      }
    };

    fit();
    const offLight = getLight().add({
      el: cv,
      shade(r, x, y) {
        lx = x - r.left;
        ly = y - r.top;
        lit = true;
        if (reduced) paint(performance.now());
      },
    });

    let last = -Infinity;
    let off: (() => void) | null = null;
    const run = (on: boolean) => {
      if (reduced) return;
      if (on && !off) {
        off = ticker.add((ms, dt) => {
          aim((ms - t0) / 1000);
          aperture.step(dt);
          if (ms - last < FRAME_MS - 2) return;
          last = ms;
          paint(ms);
        }, "write");
      }
      if (!on && off) {
        off();
        off = null;
      }
    };
    const io = new IntersectionObserver(([e]) => run(e.isIntersecting));
    io.observe(cv);
    const ro = new ResizeObserver(() => {
      fit();
      paint(performance.now());
    });
    ro.observe(cv);
    // The mono font may arrive after the first frame; measure again with it.
    document.fonts?.ready.then(() => {
      fit();
      paint(performance.now());
    });
    paint(performance.now());

    return () => {
      offLight();
      run(false);
      io.disconnect();
      ro.disconnect();
    };
  }, []);

  return (
    <>
      <canvas ref={canvas} className="au-ascii" aria-hidden="true" />
      <p className="au-hud au-hud-l" aria-hidden="true">
        <i />
        REC <span ref={tc}>00:00:00:00</span>
      </p>
      <p className="au-hud au-hud-r" aria-hidden="true">
        <span ref={stop}>f/2.8</span> · 50mm
      </p>
    </>
  );
}

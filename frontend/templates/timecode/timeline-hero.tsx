"use client";

import { useEffect, useRef } from "react";
import { follower, reducedMotion, seeded, visibleLoop } from "../motion-utils";

type Clip = { track: number; start: number; len: number; label: string; hot: boolean; seed: () => number };

const FPS = 24;
const tc = (sec: number) => {
  const f = Math.floor(sec * FPS);
  const h = Math.floor(f / (FPS * 3600));
  const m = Math.floor(f / (FPS * 60)) % 60;
  const s = Math.floor(f / FPS) % 60;
  const fr = f % FPS;
  return [h, m, s, fr].map((n) => String(n).padStart(2, "0")).join(":");
};

/**
 * The Timecode hero: an edit timeline drawn on canvas. The sequence drifts
 * on its own, scrolling the page scrubs it, and the pointer nudges the
 * playhead. The clip under the playhead is "now playing" and lights up.
 */
export function TimelineHero({ labels, accent, fg, muted, line, bg }: { labels: string[]; accent: string; fg: string; muted: string; line: string; bg: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const clock = useRef<HTMLSpanElement>(null);
  const now = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const c = canvas.current!;
    const ctx = c.getContext("2d")!;
    const still = reducedMotion();
    const names = labels.length ? labels : ["Selects", "Assembly", "Rough cut", "Fine cut", "Colour", "Picture lock"];

    // Build a long, deterministic sequence from the editor's own project names.
    const clips: Clip[] = [];
    for (let track = 0; track < 4; track++) {
      const r = seeded(`track${track}${names.join()}`);
      let t = r() * 3;
      for (let i = 0; i < 40; i++) {
        const len = track < 2 ? 2.5 + r() * 6 : 3 + r() * 9;
        const label = names[(i + track * 2) % names.length];
        clips.push({ track, start: t, len, label, hot: track === 1, seed: seeded(label + i + track) });
        t += len + (track === 0 ? 1.5 + r() * 5 : r() * 0.6);
      }
    }

    let w = 0, h = 0, dpr = 1;
    // The name, headline and meta sit at the bottom of the hero. The timeline
    // keeps clear of them: it rises, then its tracks slim down, so a long
    // name or headline never lands on the moving clips.
    const type = c.closest(".tc-hero")?.querySelector<HTMLElement>(".tc-hero-type") ?? null;
    let floor = Infinity;
    const measure = () => {
      floor = type ? type.getBoundingClientRect().top - c.getBoundingClientRect().top - 28 : Infinity;
    };
    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = c.clientWidth;
      h = c.clientHeight;
      c.width = w * dpr;
      c.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      measure();
    };
    resize();
    window.addEventListener("resize", resize);
    const ro = type ? new ResizeObserver(measure) : null;
    if (type) ro!.observe(type);
    let nowTop = -1;

    const scrub = follower(0, 60);
    const nudge = follower(0, 40);
    const onMove = (e: PointerEvent) => nudge.set(((e.clientX / w) - 0.5) * 4);
    window.addEventListener("pointermove", onMove);

    let last = performance.now();
    let drift = 8;
    let lastLabel = "";

    const draw = (ts: number) => {
      const dt = Math.min(0.05, (ts - last) / 1000);
      last = ts;
      if (!still) drift += dt * 0.9;
      scrub.set(window.scrollY / 90);
      const time = drift + scrub.step(dt) + nudge.step(dt);

      const pxPerSec = Math.max(38, w / 26);
      const playX = Math.round(w * 0.38);
      const gap = 6;
      // Ideal layout, then fit it above the type: move up (not past the HUD), then slim the tracks.
      let trackH = Math.max(34, h * 0.075);
      const minTop = 132;
      const top = Math.max(minTop, Math.min(h * 0.3, floor - 4 * (trackH + gap)));
      if (top + 4 * (trackH + gap) > floor) trackH = Math.max(18, (floor - top) / 4 - gap);
      if (top !== nowTop && now.current?.parentElement) {
        nowTop = top;
        now.current.parentElement.style.top = `${Math.round(top - 44)}px`;
      }

      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Ruler
      ctx.strokeStyle = line;
      ctx.fillStyle = muted;
      ctx.font = `11px ui-monospace, "JetBrains Mono", monospace`;
      const startSec = time - playX / pxPerSec;
      for (let s = Math.floor(startSec); s < startSec + w / pxPerSec + 1; s++) {
        const x = playX + (s - time) * pxPerSec;
        const major = s % 5 === 0;
        ctx.beginPath();
        ctx.moveTo(x + 0.5, top - (major ? 16 : 7));
        ctx.lineTo(x + 0.5, top - 2);
        ctx.stroke();
        if (major) ctx.fillText(tc(s).slice(3), x + 4, top - 8);
      }

      // Tracks
      const labelsL = ["V2", "V1", "A1", "A2"];
      for (let t = 0; t < 4; t++) {
        const y = top + t * (trackH + gap);
        ctx.fillStyle = line;
        ctx.globalAlpha = 0.35;
        ctx.fillRect(0, y, w, trackH);
        ctx.globalAlpha = 1;
        ctx.fillStyle = muted;
        ctx.fillText(labelsL[t], 12, y + trackH / 2 + 4);
      }

      let playing = "";
      for (const cl of clips) {
        const x = playX + (cl.start - time) * pxPerSec;
        const cw = cl.len * pxPerSec;
        if (x > w || x + cw < 0) continue;
        const y = top + cl.track * (trackH + gap);
        const under = playX >= x && playX <= x + cw;
        if (under && cl.track === 1) playing = cl.label;
        const audio = cl.track >= 2;
        ctx.fillStyle = audio ? line : under ? accent : fg;
        ctx.globalAlpha = audio ? 0.9 : under ? 1 : cl.track === 0 ? 0.18 : 0.28;
        ctx.fillRect(x + 1, y + 1, cw - 2, trackH - 2);
        ctx.globalAlpha = 1;
        if (audio) {
          // Waveform: deterministic per clip so it doesn't shimmer.
          const r = seeded(cl.label + cl.start);
          ctx.fillStyle = under ? accent : muted;
          for (let i = 0; i < cw - 4; i += 3) {
            const a = (Math.sin(i * 0.05 + cl.start) * 0.5 + 0.5) * 0.6 + r() * 0.4;
            const bh = a * (trackH - 10);
            ctx.fillRect(x + 2 + i, y + trackH / 2 - bh / 2, 2, bh);
          }
        } else if (cw > 60) {
          ctx.fillStyle = under ? bg : fg;
          ctx.globalAlpha = under ? 1 : 0.8;
          ctx.font = `12px ui-monospace, "JetBrains Mono", monospace`;
          ctx.save();
          ctx.beginPath();
          ctx.rect(x + 6, y, cw - 12, trackH);
          ctx.clip();
          ctx.fillText(cl.label.toUpperCase(), x + 8, y + Math.min(18, trackH / 2 + 4));
          ctx.restore();
          ctx.globalAlpha = 1;
        }
      }

      // Playhead
      const bottom = top + 4 * (trackH + gap);
      ctx.fillStyle = accent;
      ctx.fillRect(playX - 1, top - 22, 2, bottom - top + 22);
      ctx.beginPath();
      ctx.moveTo(playX - 7, top - 26);
      ctx.lineTo(playX + 7, top - 26);
      ctx.lineTo(playX, top - 16);
      ctx.fill();

      if (clock.current) clock.current.textContent = tc(Math.max(0, time) + 3600);
      if (playing !== lastLabel && now.current) {
        now.current.textContent = playing || "-";
        lastLabel = playing;
      }
    };
    const stopLoop = visibleLoop(c, (t) => { if (t - last > 1000) last = t; draw(t); });
    return () => {
      stopLoop();
      ro?.disconnect();
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onMove);
    };
  }, [labels, accent, fg, muted, line, bg]);

  return (
    <div className="tc-hero-canvas" aria-hidden="true">
      <canvas ref={canvas} />
      <div className="tc-hud">
        <span>
          REC <i className="tc-rec" />
        </span>
        <span ref={clock} className="tc-clock">
          01:00:00:00
        </span>
      </div>
      <div className="tc-now">
        <span className="tc-now-k">ON V1</span> <span ref={now}>-</span>
      </div>
    </div>
  );
}

"use client";

import { useEffect, useRef } from "react";
import { follower, reducedMotion, visibleLoop } from "@/templates/motion-utils";
import { Scene } from "./desk-reel";

/**
 * Preview vs master. Drag (or move the pointer over the frame, or use the
 * arrow keys) to wipe between what the client sees before paying and what
 * unlocks after. The handle follows on a spring so it feels like a jog wheel.
 */
export function WatermarkWipe() {
  const root = useRef<HTMLDivElement>(null);
  const range = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const el = root.current!;
    const still = reducedMotion();
    const x = follower(0.62, 140);
    let last = performance.now();
    let idle = true;
    const set = (v: number) => {
      idle = false;
      x.set(Math.min(0.98, Math.max(0.02, v)));
    };
    const onMove = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      if (e.pointerType === "mouse" || e.buttons) set((e.clientX - r.left) / r.width);
    };
    const onInput = () => set(Number(range.current!.value) / 100);
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerdown", onMove);
    range.current!.addEventListener("input", onInput);
    const stop = visibleLoop(el, (ts) => {
      const dt = Math.min(0.05, (ts - last) / 1000);
      last = ts;
      // Until someone touches it, the wipe breathes gently so it reads as interactive.
      if (idle && !still) x.set(0.55 + Math.sin(ts / 1400) * 0.18);
      const v = still ? x.get() : x.step(dt);
      el.style.setProperty("--x", (v * 100).toFixed(2) + "%");
      if (!idle) range.current!.value = String(Math.round(v * 100));
    });
    return () => {
      stop();
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerdown", onMove);
    };
  }, []);

  return (
    <div ref={root} className="lp-wipe">
      <div className="lp-wipe-layer lp-wipe-master">
        <Scene id="m" />
        <span className="lp-wipe-tag">Master · after payment</span>
      </div>
      <div className="lp-wipe-layer lp-wipe-preview" aria-hidden="true">
        <Scene id="p" />
        <div className="lp-wm is-on">
          <span className="lp-wm-big">PREVIEW</span>
          <span className="lp-wm-line">ACME FILMS · PREVIEW · NOT FOR DISTRIBUTION</span>
          <span className="lp-wm-line lp-wm-line-2">ACME FILMS · PREVIEW · NOT FOR DISTRIBUTION</span>
          <span className="lp-wm-tc">00:00:42:11</span>
        </div>
        <span className="lp-wipe-tag">Preview · 720p · what the client sees</span>
      </div>
      <div className="lp-wipe-handle" aria-hidden="true">
        <i />
      </div>
      <input ref={range} className="lp-wipe-range" type="range" min={0} max={100} defaultValue={62} aria-label="Compare the watermarked preview with the unlocked master" />
    </div>
  );
}

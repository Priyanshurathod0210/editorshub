"use client";

/**
 * The marketing-site cursor.
 *
 * A precise dot that sits exactly on the pointer (never lags, so aiming is
 * honest) and a ring that follows on a spring and changes shape with what it
 * is over:
 *
 *   a, button, [data-cursor="link"]   ring opens up
 *   [data-cursor="snap"]              ring wraps the element's own shape and
 *                                     the element leans toward the pointer
 *                                     (magnetic), like a pointer on iPadOS
 *   [data-cursor-label="Drag"]        ring becomes a solid disc with a label
 *   [data-cursor="none"]              hidden (an element draws its own)
 *   text fields                       hidden; the native I-beam shows
 *
 * Mouse and pen only. Touch, and prefers-reduced-motion, keep the system
 * cursor and nothing here mounts.
 */
import { useEffect, useRef } from "react";
import { Spring } from "@/lib/motion/math";
import { ticker } from "@/lib/motion/ticker";

type Mode = "default" | "link" | "snap" | "label" | "none" | "text";

const TEXT = 'input:not([type="button"]):not([type="submit"]):not([type="checkbox"]):not([type="radio"]),textarea,select,[contenteditable="true"]';
const TARGETS = `[data-cursor],[data-cursor-label],a,button,label,summary,${TEXT}`;

export function Cursor() {
  const root = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLSpanElement>(null);
  const dot = useRef<HTMLSpanElement>(null);
  const label = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (!fine.matches || reduced.matches) return;
    const R = root.current!, ring_ = ring.current!, dot_ = dot.current!, label_ = label.current!;
    const html = document.documentElement;
    html.classList.add("has-cursor");

    const BASE = 34;
    const sp = { stiffness: 380, ratio: 0.92, precision: 0.05 };
    const x = new Spring(-100, sp), y = new Spring(-100, sp);
    const w = new Spring(BASE, sp), h = new Spring(BASE, sp), r = new Spring(BASE / 2, sp);
    const press = new Spring(1, { stiffness: 500, ratio: 0.7, precision: 0.002 });
    let px = -100, py = -100, visible = false, first = true;
    let mode: Mode = "default";
    let target: HTMLElement | null = null;
    let rect: DOMRect | null = null;
    let radius = 12;
    // Elements currently leaning toward the pointer (and those relaxing back).
    const magnets = new Map<HTMLElement, { x: Spring; y: Spring }>();
    let stop: (() => void) | null = null;

    const classify = (el: HTMLElement | null): Mode => {
      if (!el) return "default";
      if (el.matches(TEXT)) return "text";
      const c = el.dataset.cursor;
      if (c === "none") return "none";
      if (el.dataset.cursorLabel) return "label";
      if (c === "snap") return "snap";
      return "link";
    };

    const setMode = (el: HTMLElement | null) => {
      const m = classify(el);
      if (target && target !== el && magnets.has(target)) {
        const mg = magnets.get(target)!;
        mg.x.set(0);
        mg.y.set(0);
      }
      target = el;
      mode = m;
      R.dataset.mode = m;
      if (m === "label") label_.textContent = el!.dataset.cursorLabel ?? "";
      if (m === "snap" && el) {
        radius = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 12;
        if (!magnets.has(el)) magnets.set(el, { x: new Spring(0, { stiffness: 220, ratio: 0.75, precision: 0.02 }), y: new Spring(0, { stiffness: 220, ratio: 0.75, precision: 0.02 }) });
      }
      run();
    };

    const read = () => {
      rect = mode === "snap" && target ? target.getBoundingClientRect() : null;
    };

    const update = (_t: number, dt: number) => {
      // Ring geometry for the current mode.
      if (mode === "snap" && rect) {
        const cx = rect.left + rect.width / 2, cy = rect.top + rect.height / 2;
        const pull = 0.14;
        x.set(cx + (px - cx) * pull);
        y.set(cy + (py - cy) * pull);
        w.set(rect.width + 10);
        h.set(rect.height + 10);
        r.set(radius + 5);
        const mg = magnets.get(target!);
        if (mg) {
          mg.x.set((px - cx) * 0.2);
          mg.y.set((py - cy) * 0.25);
        }
      } else {
        x.set(px);
        y.set(py);
        const s = mode === "link" ? 58 : mode === "label" ? 88 : mode === "none" || mode === "text" ? 6 : BASE;
        w.set(s);
        h.set(s);
        r.set(s / 2);
      }
      let moving = false;
      for (const s of [x, y, w, h, r, press]) moving = s.step(dt) || moving;
      for (const [el, mg] of magnets) {
        const a = mg.x.step(dt), b = mg.y.step(dt);
        el.style.translate = `${mg.x.value.toFixed(2)}px ${mg.y.value.toFixed(2)}px`;
        if (!a && !b && el !== target) {
          el.style.translate = "";
          magnets.delete(el);
        } else moving = true;
      }
      // Paint.
      const k = press.value;
      ring_.style.transform = `translate3d(${(x.value - w.value / 2).toFixed(2)}px, ${(y.value - h.value / 2).toFixed(2)}px, 0) scale(${k.toFixed(3)})`;
      ring_.style.width = `${w.value.toFixed(2)}px`;
      ring_.style.height = `${h.value.toFixed(2)}px`;
      ring_.style.borderRadius = `${r.value.toFixed(2)}px`;
      dot_.style.transform = `translate3d(${px - 3}px, ${py - 3}px, 0)`;
      if (!moving && mode !== "snap") halt();
    };

    const run = () => {
      if (stop) return;
      const a = ticker.add(read, "read");
      const b = ticker.add(update, "write");
      stop = () => {
        a();
        b();
      };
    };
    const halt = () => {
      stop?.();
      stop = null;
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") {
        if (visible) R.dataset.visible = "false";
        visible = false;
        return;
      }
      px = e.clientX;
      py = e.clientY;
      if (first) {
        first = false;
        x.jump(px);
        y.jump(py);
      }
      if (!visible) {
        visible = true;
        R.dataset.visible = "true";
      }
      run();
    };
    const onOver = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      const el = (e.target as Element | null)?.closest?.(TARGETS) as HTMLElement | null;
      if (el !== target) setMode(el);
    };
    const onLeave = () => {
      visible = false;
      R.dataset.visible = "false";
      setMode(null);
    };
    const onDown = () => {
      press.set(0.82);
      run();
    };
    const onUp = () => {
      press.set(1);
      run();
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerover", onOver, { passive: true });
    html.addEventListener("pointerleave", onLeave);
    window.addEventListener("pointerdown", onDown, { passive: true });
    window.addEventListener("pointerup", onUp, { passive: true });
    window.addEventListener("blur", onLeave);

    return () => {
      halt();
      html.classList.remove("has-cursor");
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerover", onOver);
      html.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("blur", onLeave);
      for (const el of magnets.keys()) el.style.translate = "";
    };
  }, []);

  return (
    <div ref={root} className="cur" data-visible="false" data-mode="default" aria-hidden="true">
      <span ref={ring} className="cur-ring">
        <span ref={label} className="cur-label" />
      </span>
      <span ref={dot} className="cur-dot" />
    </div>
  );
}

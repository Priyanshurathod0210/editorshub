"use client";

import { useEffect, useMemo, useRef, type CSSProperties } from "react";
import { clamp, follower, reducedMotion } from "../motion-utils";
import { AXES, graphemes } from "./axes";
import { curveStore } from "./ease";
import { useCurve } from "./graph-editor";

/**
 * Runs `update` on scroll and resize while `el` is on screen (and once on
 * mount and whenever the curve changes). One rAF per change, nothing while
 * the element is away.
 */
function useScrollLinked(ref: React.RefObject<HTMLElement | null>, update: (el: HTMLElement) => void) {
  const cb = useRef(update);
  useEffect(() => {
    cb.current = update;
  });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let raf = 0,
      listening = false;
    const run = () => {
      raf = 0;
      cb.current(el);
    };
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(run);
    };
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting && !listening) {
        listening = true;
        window.addEventListener("scroll", schedule, { passive: true });
        window.addEventListener("resize", schedule);
      } else if (!e.isIntersecting && listening) {
        listening = false;
        window.removeEventListener("scroll", schedule);
        window.removeEventListener("resize", schedule);
      }
      schedule();
    });
    io.observe(el);
    const unsub = curveStore.subscribe(schedule);
    run();
    return () => {
      io.disconnect();
      unsub();
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [ref]);
}

/**
 * The process as keyframes on a value graph. Each step is a keyframe, the
 * line between them is the site's curve, and scrolling moves a playhead
 * along it: keyframes it has passed turn solid, and the step under it lights
 * up. Bend the curve and the graph redraws.
 */
export function KfProcess({ steps }: { steps: { title: string; body: string }[] }) {
  const curve = useCurve();
  const root = useRef<HTMLDivElement>(null);
  const n = steps.length;
  // Keyframes sit at the centres of the step columns below, so text and graph line up.
  const W = 1000,
    H = 240,
    TOP = 36,
    BOT = 204,
    L = W / (2 * Math.max(1, n)),
    R = W - L;
  const pts = useMemo(
    () =>
      steps.map((_, i) => ({
        x: n > 1 ? L + (i * (R - L)) / (n - 1) : W / 2,
        y: n > 1 ? BOT - (i * (BOT - TOP)) / (n - 1) : H / 2,
      })),
    [steps, n, L, R],
  );
  const [x1, y1, x2, y2] = curve;
  let d = `M${pts[0].x} ${pts[0].y}`;
  for (let i = 1; i < n; i++) {
    const a = pts[i - 1],
      b = pts[i],
      dx = b.x - a.x,
      dy = b.y - a.y;
    d += ` C${a.x + x1 * dx} ${a.y + y1 * dy} ${a.x + x2 * dx} ${a.y + y2 * dy} ${b.x} ${b.y}`;
  }

  useScrollLinked(root, (el) => {
    const r = el.getBoundingClientRect();
    const vh = window.innerHeight;
    const p = reducedMotion() ? 1 : clamp((vh * 0.82 - r.top) / (r.height * 0.7 + vh * 0.25));
    const x = L + p * (R - L);
    // The dot rides the graph: find the segment, then the eased value inside it.
    const seg = Math.min(n - 2, Math.floor(p * (n - 1)));
    let y = pts[0].y;
    if (n > 1) {
      const u = p * (n - 1) - seg;
      const a = pts[seg],
        b = pts[seg + 1];
      y = a.y + (b.y - a.y) * curveStore.ease(u);
    }
    el.style.setProperty("--ph", String(x / W));
    el.querySelector(".kf-pg-head")?.setAttribute("transform", `translate(${x.toFixed(1)} 0)`);
    el.querySelector(".kf-pg-dot")?.setAttribute("cy", y.toFixed(1));
    const reached = Math.floor(p * (n - 1) + 0.02);
    el.querySelectorAll<HTMLElement>("[data-step]").forEach((s) => s.classList.toggle("is-on", +s.dataset.step! <= reached));
  });

  return (
    <div ref={root} className="kf-pg" style={{ ["--n" as string]: n }}>
      <svg className="kf-pg-graph" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
        {[0, 0.25, 0.5, 0.75, 1].map((g) => (
          <line key={g} className="kf-pg-grid" x1={L} x2={R} y1={TOP + g * (BOT - TOP)} y2={TOP + g * (BOT - TOP)} />
        ))}
        <path className="kf-pg-curve" d={d} vectorEffect="non-scaling-stroke" />
        {pts.map((p, i) => (
          <g key={i} data-step={i} className="kf-pg-key">
            <line className="kf-pg-drop" x1={p.x} x2={p.x} y1={p.y} y2={H} vectorEffect="non-scaling-stroke" />
            <rect x={p.x - 7} y={p.y - 7} width={14} height={14} transform={`rotate(45 ${p.x} ${p.y})`} vectorEffect="non-scaling-stroke" />
          </g>
        ))}
        <g className="kf-pg-head">
          <line x1={0} x2={0} y1={0} y2={H} vectorEffect="non-scaling-stroke" />
          <circle className="kf-pg-dot" cx={0} cy={BOT} r={5} />
        </g>
      </svg>
      <ol className="kf-pg-steps">
        {steps.map((s, i) => (
          <li key={s.title} data-step={i} style={{ ["--x" as string]: pts[i].x / W }}>
            <span className="kf-pg-n">Key {String(i + 1).padStart(2, "0")}</span>
            <strong>{s.title}</strong>
            <span>{s.body}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

/**
 * A figure that counts up as it scrolls into view, through the site's curve
 * (so with Overshoot it overshoots). "120+", "48h" and "4.9" keep their
 * prefix, suffix and decimals.
 */
export function KfStat({ value, label }: { value: string; label: string }) {
  const el = useRef<HTMLElement>(null);
  const m = value.match(/^(\D*)([\d,]*\.?\d+)(.*)$/);
  const target = m ? parseFloat(m[2].replace(/,/g, "")) : NaN;
  const decimals = m?.[2].includes(".") ? m[2].split(".")[1].length : 0;
  const num = useRef<HTMLSpanElement>(null);
  useScrollLinked(el, (node) => {
    if (!num.current || Number.isNaN(target)) return;
    const r = node.getBoundingClientRect();
    const p = reducedMotion() ? 1 : clamp((window.innerHeight - r.top) / (window.innerHeight * 0.45));
    const v = target * curveStore.ease(p);
    num.current.textContent = v.toLocaleString("en-IN", {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });
  });
  return (
    <div ref={el as React.RefObject<HTMLDivElement>} className="kf-stat">
      <dt>{label}</dt>
      <dd aria-label={value}>
        {m ? (
          <>
            {m[1]}
            <span ref={num}>{m[2]}</span>
            {m[3]}
          </>
        ) : (
          value
        )}
      </dd>
    </div>
  );
}

/**
 * A line of display type with the hero's lens: letters near the pointer (or
 * a finger) grow wider and heavier through the font's axes and settle back
 * on a spring. Runs only while the pointer is over it.
 */
export function KfKinetic({ text, as: Tag = "h2", className, display, style }: { text: string; as?: "h1" | "h2" | "p" | "span"; className?: string; display: string; style?: CSSProperties }) {
  const root = useRef<HTMLElement>(null);
  const words = useMemo(() => text.split(/\s+/).filter(Boolean).map(graphemes), [text]);
  const axes = AXES[display] ?? AXES.gothic;

  useEffect(() => {
    const el = root.current;
    if (!el || reducedMotion()) return;
    const ls = [...el.querySelectorAll<HTMLElement>(".kf-l")];
    const fw = ls.map(() => follower(0, 150)),
      fg = ls.map(() => follower(0, 150));
    let centres: { x: number; y: number }[] = [];
    let pointer: { x: number; y: number } | null = null;
    let raf = 0,
      prev = 0,
      size = 16;
    let rest = { wdth: axes.rest.wdth, wght: axes.rest.wght };
    const measure = () => {
      const cs = getComputedStyle(el);
      rest = {
        wdth: parseFloat(cs.getPropertyValue("--kf-wdth")) || axes.rest.wdth,
        wght: parseFloat(cs.getPropertyValue("--kf-wght")) || axes.rest.wght,
      };
      const saved = ls.map((l) => l.style.fontVariationSettings);
      ls.forEach((l) => (l.style.fontVariationSettings = ""));
      centres = ls.map((l) => {
        const r = l.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      });
      ls.forEach((l, i) => (l.style.fontVariationSettings = saved[i]));
      size = parseFloat(getComputedStyle(el).fontSize);
    };
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - (prev || now)) / 1000);
      prev = now;
      let moving = !!pointer;
      ls.forEach((l, i) => {
        let k = 0;
        if (pointer) {
          const dx = (pointer.x - centres[i].x) / (size * 0.8),
            dy = (pointer.y - centres[i].y) / (size * 0.9);
          k = Math.exp(-dx * dx - dy * dy);
        }
        fw[i].set(k * axes.lens.wdth);
        fg[i].set(k * axes.lens.wght);
        const w = fw[i].step(dt),
          g = fg[i].step(dt);
        if (Math.abs(w) > 0.3 || Math.abs(g) > 1) moving = true;
        l.style.fontVariationSettings = `"wdth" ${Math.min(axes.wdth[1], rest.wdth + w).toFixed(1)}, "wght" ${Math.round(Math.min(axes.wght[1], rest.wght + g))}`;
      });
      raf = moving ? requestAnimationFrame(tick) : 0;
      // Settled: hand the letters back to the stylesheet (and its hover transitions).
      if (!raf) ls.forEach((l) => (l.style.fontVariationSettings = ""));
      if (!raf) prev = 0;
    };
    const onMove = (e: PointerEvent) => {
      // Page coordinates shift with scroll; re-read the centres when the pointer arrives.
      if (!pointer) measure();
      pointer = { x: e.clientX, y: e.clientY };
      if (!raf) raf = requestAnimationFrame(tick);
    };
    const onLeave = () => {
      pointer = null;
      if (!raf) raf = requestAnimationFrame(tick);
    };
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerdown", onMove);
    el.addEventListener("pointerleave", onLeave);
    el.addEventListener("pointercancel", onLeave);
    window.addEventListener("scroll", onLeave, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerdown", onMove);
      el.removeEventListener("pointerleave", onLeave);
      el.removeEventListener("pointercancel", onLeave);
      window.removeEventListener("scroll", onLeave);
    };
  }, [words, axes]);

  // A long single word ("Capabilities" set wide on a phone) must never run
  // off the page: scale the whole line down until its widest word fits the
  // column, with room left for the lens to widen letters under the pointer.
  useEffect(() => {
    const el = root.current;
    const box = el?.parentElement;
    if (!el || !box || getComputedStyle(el).display === "inline") return;
    let fit = 1;
    const run = () => {
      const cs = getComputedStyle(box);
      const avail = (box.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)) * 0.94;
      const widest = Math.max(0, ...[...el.querySelectorAll<HTMLElement>(".kf-word")].map((w) => w.offsetWidth)) / fit;
      const next = widest > avail && avail > 0 ? Math.max(0.25, avail / widest) : 1;
      if (Math.abs(next - fit) < 0.003) return;
      fit = next;
      if (fit === 1) el.style.removeProperty("--kf-fit");
      else el.style.setProperty("--kf-fit", fit.toFixed(4));
    };
    run();
    const ro = new ResizeObserver(run);
    ro.observe(box);
    document.fonts?.addEventListener("loadingdone", run);
    return () => {
      ro.disconnect();
      document.fonts?.removeEventListener("loadingdone", run);
    };
  }, [words]);

  const T = Tag as "h2";
  return (
    <T ref={root as React.RefObject<HTMLHeadingElement>} className={`kf-kinetic ${className ?? ""}`} aria-label={text} style={style}>
      {words.map((w, wi) => [
        wi > 0 ? " " : null,
        <span key={wi} className="kf-word" aria-hidden="true">
          {w.map((ch, ci) => (
            <span key={ci} className="kf-l">
              {ch}
            </span>
          ))}
        </span>,
      ])}
    </T>
  );
}

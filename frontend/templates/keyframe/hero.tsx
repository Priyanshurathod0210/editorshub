"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent as RPointerEvent, type KeyboardEvent as RKeyboardEvent } from "react";
import { follower, reducedMotion, visibleLoop } from "../motion-utils";
import { REST, keyTimes, moves, poseAt, schedule, slotAt, timecode, type Pose } from "./comp";
import { curveStore } from "./ease";
import { GraphEditor } from "./graph-editor";
import { AXES, graphemes } from "./axes";

/**
 * The Keyframe hero. The editor's name is a live composition: every letter
 * is a layer, the comp loops through short type studies (hop, stretch, roll,
 * weight), and the visitor can pause it, scrub it on the timeline, bend its
 * easing in the graph editor, or run a finger or cursor across the name to
 * pull the letters wider and heavier through the font's own width and weight
 * axes. One letter is always selected like a layer (bounding box, anchor
 * point and, while it moves, its motion path); hovering or tapping another
 * letter selects that one. The name sits inside the comp's safe guides.
 */

/** Splits words into k contiguous lines, minimising the widest line. Names are short, so exhaustive search is fine. */
function partition(widths: number[], space: number, k: number): { breaks: number[]; widest: number } {
  const n = widths.length;
  const lineW = (a: number, b: number) => widths.slice(a, b).reduce((s, w) => s + w, 0) + space * (b - a - 1);
  let best = { breaks: [n], widest: lineW(0, n) };
  const rec = (start: number, left: number, acc: number[], widest: number) => {
    if (widest >= best.widest) return;
    if (left === 1) {
      const w = Math.max(widest, lineW(start, n));
      if (w < best.widest) best = { breaks: [...acc, n], widest: w };
      return;
    }
    for (let end = start + 1; end <= n - left + 1; end++) rec(end, left - 1, [...acc, end], Math.max(widest, lineW(start, end)));
  };
  if (k > 1 && n > 1) {
    best = { breaks: [n], widest: Infinity };
    rec(0, Math.min(k, n), [], 0);
  }
  return best;
}

type Props = {
  name: string;
  headline: string;
  eyebrow: string[];
  availability?: string;
  display: string;
};

export function KeyframeHero({ name, headline, eyebrow, availability, display }: Props) {
  const words = useMemo(() => name.trim().split(/\s+/).filter(Boolean), [name]);
  const letters = useMemo(() => words.map(graphemes), [words]);
  const count = letters.reduce((n, w) => n + w.length, 0);
  const sched = useMemo(() => schedule(count), [count]);
  const keys = useMemo(() => keyTimes(sched), [sched]);
  const axes = AXES[display] ?? AXES.gothic;

  const root = useRef<HTMLElement>(null);
  const h1 = useRef<HTMLHeadingElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const dims = useRef<HTMLSpanElement>(null);
  const measure = useRef<HTMLSpanElement>(null);
  const els = useRef<(HTMLSpanElement | null)[]>([]);
  const sel = useRef<SVGSVGElement>(null);
  const head = useRef<HTMLSpanElement>(null);
  const tc = useRef<HTMLSpanElement>(null);
  const studyLabel = useRef<HTMLSpanElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const diamonds = useRef<(HTMLSpanElement | null)[]>([]);

  // Breaks are null until measured: the server renders one wrapping line.
  const [breaks, setBreaks] = useState<number[] | null>(null);
  const [playing, setPlaying] = useState(true);
  const state = useRef({
    t: 0,
    playing: true,
    scrubbing: false,
    wasPlaying: true,
    hover: -1,
    pick: 0,
    pointer: null as null | { x: number; y: number },
    rest: [] as { cx: number; cy: number }[],
    size: 100,
    still: false,
  });

  /* ---------- Fit: largest size that fits, fewest lines, never below a readable minimum ---------- */
  const fit = useCallback(() => {
    const el = h1.current,
      m = measure.current;
    if (!el || !m) return;
    el.style.fontSize = "";
    const max = parseFloat(getComputedStyle(el).fontSize);
    const avail = el.clientWidth * 0.94; // headroom for the stretch studies and the lens
    const widths = words.map((w) => {
      m.textContent = w;
      return m.getBoundingClientRect().width;
    });
    m.textContent = "x x";
    const xx = m.getBoundingClientRect().width;
    m.textContent = "xx";
    const space = xx - m.getBoundingClientRect().width;
    m.textContent = "";
    const ref = parseFloat(getComputedStyle(m).fontSize) || 100;
    // One line unless breaking makes the name a good deal bigger (on a phone,
    // "Mira / Kapoor" over two lines is nearly twice the size of one), and
    // never taller than the share of the screen the stage can give it.
    const budget = window.innerHeight * (window.innerHeight > window.innerWidth ? 0.42 : 0.4);
    let pick = partition(widths, space, 1);
    let size = Math.min(max, (avail * ref) / pick.widest);
    for (let k = 2; k <= words.length; k++) {
      const p = partition(widths, space, k);
      const s = Math.min(max, (avail * ref) / p.widest, budget / (k * 0.9));
      if (s >= size * 1.35) {
        pick = p;
        size = s;
      }
    }
    el.style.fontSize = `${size}px`;
    state.current.size = size;
    setBreaks((b) => (b && b.join() === pick.breaks.join() ? b : pick.breaks));
  }, [words]);

  useEffect(() => {
    fit();
    let lastW = h1.current?.clientWidth ?? 0;
    const ro = new ResizeObserver(() => {
      const w = h1.current?.clientWidth ?? 0;
      if (Math.abs(w - lastW) < 1) return;
      lastW = w;
      fit();
    });
    if (h1.current) ro.observe(h1.current);
    // Faces load on first use, after the first measure; refit when they arrive.
    let alive = true;
    const refit = () => alive && fit();
    document.fonts?.ready.then(refit);
    document.fonts?.addEventListener("loadingdone", refit);
    return () => {
      alive = false;
      ro.disconnect();
      document.fonts?.removeEventListener("loadingdone", refit);
    };
  }, [fit]);

  /** Resting centres of the letters, for the lens. Read with every letter at rest. */
  const measureRest = useCallback(() => {
    const el = h1.current;
    if (!el) return;
    const saved = els.current.map((l) => (l ? [l.style.transform, l.style.fontVariationSettings] : null));
    els.current.forEach((l) => {
      if (l) {
        l.style.transform = "";
        l.style.fontVariationSettings = "";
      }
    });
    const base = el.getBoundingClientRect();
    state.current.rest = els.current.map((l) => {
      if (!l) return { cx: 0, cy: 0 };
      const r = l.getBoundingClientRect();
      return {
        cx: r.left - base.left + r.width / 2,
        cy: r.top - base.top + r.height / 2,
      };
    });
    els.current.forEach((l, i) => {
      if (l && saved[i]) {
        l.style.transform = saved[i]![0];
        l.style.fontVariationSettings = saved[i]![1];
      }
    });
  }, []);

  useLayoutEffect(() => {
    measureRest();
  }, [breaks, measureRest]);

  useEffect(() => {
    const ro = new ResizeObserver(() => measureRest());
    if (h1.current) ro.observe(h1.current);
    return () => ro.disconnect();
  }, [measureRest]);

  // The guides read out the stage's real size, like a comp's resolution.
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      if (dims.current) dims.current.textContent = `${Math.round(el.clientWidth)} × ${Math.round(el.clientHeight)}`;
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  /* ---------- The loop ---------- */
  useEffect(() => {
    const s = state.current;
    s.still = reducedMotion();
    if (s.still) {
      s.playing = false;
      setPlaying(false);
    }
    const lens = Array.from({ length: count }, () => ({
      w: follower(0, 140),
      g: follower(0, 140),
      y: follower(0, 140),
    }));
    const pose: Pose = { ...REST };
    const last: string[] = [];
    const lastV: string[] = [];
    let prev = performance.now();
    let lastKey = -2;
    let lastSlot: number | null = -1;
    // Resting axes come from the stylesheet (--kf-wdth, --kf-wght), so CSS stays the one source.
    const cs = h1.current ? getComputedStyle(h1.current) : null;
    const rest = {
      wdth: parseFloat(cs?.getPropertyValue("--kf-wdth") ?? "") || axes.rest.wdth,
      wght: parseFloat(cs?.getPropertyValue("--kf-wght") ?? "") || axes.rest.wght,
    };

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - prev) / 1000);
      prev = now;
      if (s.playing && !s.scrubbing) s.t = (s.t + dt) % sched.total;
      const ease = curveStore.ease;
      const size = s.size;

      // Selection overlay: read the selected letter's box before this frame's writes.
      const picked = s.hover >= 0 ? s.hover : Math.min(s.pick, count - 1);
      let box: DOMRect | null = null,
        base: DOMRect | null = null;
      if (els.current[picked] && h1.current) {
        box = els.current[picked]!.getBoundingClientRect();
        base = h1.current.getBoundingClientRect();
      }

      for (let i = 0; i < count; i++) {
        const el = els.current[i];
        if (!el) continue;
        poseAt(sched, i, s.t, ease, pose);
        // The lens: letters near the pointer widen, gain weight and lift a little.
        let k = 0;
        const r = s.rest[i];
        if (s.pointer && r && !s.still) {
          const dx = (s.pointer.x - r.cx) / (size * 0.75);
          const dy = (s.pointer.y - r.cy) / (size * 0.8);
          k = Math.exp(-(dx * dx) - dy * dy);
        }
        const L = lens[i];
        L.w.set(k * axes.lens.wdth);
        L.g.set(k * axes.lens.wght);
        L.y.set(-k * 0.05);
        const lw = L.w.step(dt),
          lg = L.g.step(dt),
          ly = L.y.step(dt);
        const wdth = Math.min(axes.wdth[1], Math.max(axes.wdth[0], rest.wdth + pose.wdth + lw));
        const wght = Math.min(axes.wght[1], Math.max(axes.wght[0], rest.wght + pose.wght + lg));
        const tf = `perspective(6em) translate3d(${pose.x.toFixed(3)}em, ${(pose.y + ly).toFixed(3)}em, 0) rotate(${pose.rot.toFixed(2)}deg) rotateX(${pose.rx.toFixed(1)}deg) scaleY(${pose.sy.toFixed(3)})`;
        const fv = `"wdth" ${wdth.toFixed(1)}, "wght" ${Math.round(wght)}`;
        if (tf !== last[i]) {
          el.style.transform = tf;
          last[i] = tf;
        }
        if (fv !== lastV[i]) {
          el.style.fontVariationSettings = fv;
          lastV[i] = fv;
        }
      }

      drawSelection(picked, box, base);

      // Timeline: playhead, timecode, the study under the playhead, and passed keyframes.
      const p = s.t / sched.total;
      if (head.current) head.current.style.transform = `translateX(${(p * 100).toFixed(3)}%)`;
      if (tc.current) tc.current.textContent = timecode(s.t);
      track.current?.setAttribute("aria-valuenow", s.t.toFixed(1));
      const slot = slotAt(sched, s.t);
      const si = slot ? sched.slots.indexOf(slot) : null;
      if (si !== lastSlot && studyLabel.current) {
        studyLabel.current.textContent = si === null ? "Hold" : `${String(si + 1).padStart(2, "0")} ${sched.slots[si].study.name}`;
        lastSlot = si;
      }
      let passed = -1;
      for (let j = 0; j < keys.length; j++) if (keys[j].t <= s.t) passed = j;
      if (passed !== lastKey) {
        diamonds.current.forEach((d, j) => d?.classList.toggle("is-on", j <= passed));
        lastKey = passed;
      }
    };

    // Draws the bounding box, handles, anchor point and motion path of the selected letter.
    const drawSelection = (i: number, box: DOMRect | null, base: DOMRect | null) => {
      const svg = sel.current;
      if (!svg) return;
      if (!box || !base) {
        if (svg.dataset.on) {
          svg.replaceChildren();
          delete svg.dataset.on;
        }
        return;
      }
      svg.dataset.on = "1";
      const NS = "http://www.w3.org/2000/svg";
      const x = box.left - base.left,
        y = box.top - base.top,
        w = box.width,
        h = box.height;
      const parts: Element[] = [];
      const mk = (tag: string, attrs: Record<string, string | number>) => {
        const e = document.createElementNS(NS, tag);
        for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
        parts.push(e);
        return e;
      };
      mk("rect", { x, y, width: w, height: h, class: "kf-sel-box" });
      for (const [hx, hy] of [
        [0, 0],
        [0.5, 0],
        [1, 0],
        [0, 0.5],
        [1, 0.5],
        [0, 1],
        [0.5, 1],
        [1, 1],
      ])
        mk("rect", {
          x: x + hx * w - 3,
          y: y + hy * h - 3,
          width: 6,
          height: 6,
          class: "kf-sel-h",
        });
      const ax = x + w / 2,
        ay = y + h * 0.8;
      mk("circle", { cx: ax, cy: ay, r: 5, class: "kf-sel-anchor" });
      mk("path", {
        d: `M${ax - 9} ${ay}H${ax + 9}M${ax} ${ay - 9}V${ay + 9}`,
        class: "kf-sel-anchor",
      });
      // Motion path: where this letter's anchor travels during the current (or next) moving study.
      const cur = slotAt(sched, state.current.t);
      const slot = cur && moves(cur.study) ? cur : null;
      if (slot) {
        const size = state.current.size;
        const now = poseAt(sched, i, state.current.t, curveStore.ease);
        const ox = ax - now.x * size,
          oy = ay - now.y * size;
        const p: Pose = { ...REST };
        let d = "";
        for (let k = 0; k <= 48; k++) {
          const t = slot.start + i * slot.stagger + (slot.study.dur * k) / 48;
          poseAt(sched, i, t, curveStore.ease, p);
          d += `${k ? "L" : "M"}${(ox + p.x * size).toFixed(1)} ${(oy + p.y * size).toFixed(1)}`;
        }
        mk("path", { d, class: "kf-sel-path" });
        const ks = new Set<number>();
        (slot.study.tracks.y ?? []).forEach(([kt]) => ks.add(kt));
        (slot.study.tracks.x ?? []).forEach(([kt]) => ks.add(kt));
        ks.forEach((kt) => {
          poseAt(sched, i, slot.start + i * slot.stagger + kt, curveStore.ease, p);
          mk("rect", {
            x: ox + p.x * size - 3,
            y: oy + p.y * size - 3,
            width: 6,
            height: 6,
            class: "kf-sel-key",
          });
        });
      }
      const label = mk("text", { x: x, y: y - 8, class: "kf-sel-label" });
      label.textContent = `${i + 1}  ${els.current[i]?.textContent ?? ""}`;
      svg.replaceChildren(...parts);
    };

    const stop = visibleLoop(root.current!, frame);
    // Paint one frame even when the loop never starts (reduced motion, or off screen on load).
    frame(performance.now());
    return stop;
  }, [count, sched, keys, axes]);

  /* ---------- Pointer and keyboard ---------- */
  const onNamePointer = (e: RPointerEvent<HTMLHeadingElement>) => {
    const b = h1.current!.getBoundingClientRect();
    state.current.pointer = { x: e.clientX - b.left, y: e.clientY - b.top };
    const i = (e.target as HTMLElement).closest<HTMLElement>("[data-i]")?.dataset.i;
    if (e.pointerType === "mouse") state.current.hover = i !== undefined ? +i : -1;
    // Touch has no hover: a tap moves the selection instead.
    else if (e.type === "pointerdown" && i !== undefined) state.current.pick = +i;
  };
  const onNameLeave = () => {
    state.current.pointer = null;
    state.current.hover = -1;
  };

  const togglePlay = () => {
    const s = state.current;
    s.playing = !s.playing;
    setPlaying(s.playing);
  };
  const scrubTo = (clientX: number) => {
    const r = track.current!.getBoundingClientRect();
    state.current.t = Math.min(0.999, Math.max(0, (clientX - r.left) / r.width)) * sched.total;
  };
  const onTrackDown = (e: RPointerEvent<HTMLDivElement>) => {
    const s = state.current;
    e.currentTarget.setPointerCapture(e.pointerId);
    s.scrubbing = true;
    s.wasPlaying = s.playing;
    scrubTo(e.clientX);
  };
  const onTrackMove = (e: RPointerEvent<HTMLDivElement>) => state.current.scrubbing && scrubTo(e.clientX);
  const onTrackUp = () => {
    state.current.scrubbing = false;
  };
  const onTrackKey = (e: RKeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? 1 : 1 / 24;
    const s = state.current;
    if (e.key === "ArrowRight") s.t = Math.min(sched.total - 0.001, s.t + step);
    else if (e.key === "ArrowLeft") s.t = Math.max(0, s.t - step);
    else if (e.key === "Home") s.t = 0;
    else if (e.key === " " || e.key === "k") togglePlay();
    else return;
    e.preventDefault();
  };

  // Lines from the measured breaks; one line that wraps naturally before the first measure.
  let gi = 0;
  const lineWords: string[][][] = [];
  const b = breaks ?? [letters.length];
  b.reduce((start, end) => {
    lineWords.push(letters.slice(start, end));
    return end;
  }, 0);

  return (
    <section ref={root} className="kf-hero" data-kf-coords>
      <div className="kf-hero-top">
        <p className="kf-eyebrow">
          {eyebrow.map((x, i) => (
            <span key={i}>{x}</span>
          ))}
        </p>
        {availability && (
          <p className="kf-avail">
            <i aria-hidden="true" /> {availability}
          </p>
        )}
      </div>

      <div ref={stage} className="kf-stage">
        <div className="kf-guides" aria-hidden="true">
          <i className="kf-g-tl" />
          <i className="kf-g-tr" />
          <i className="kf-g-bl" />
          <i className="kf-g-br" />
          <i className="kf-g-x" />
          <span className="kf-g-label">
            Title safe <span ref={dims} />
          </span>
        </div>
        <h1
          ref={h1}
          className={`kf-name ${breaks ? "is-fit" : ""}`}
          aria-label={name}
          style={{
            ["--chars" as string]: Math.max(...words.map((w) => w.length), 4),
          }}
          onPointerMove={onNamePointer}
          onPointerDown={onNamePointer}
          onPointerLeave={onNameLeave}
          onPointerCancel={onNameLeave}
          data-cursor=""
        >
          <span ref={measure} className="kf-name-measure" aria-hidden="true" />
          {lineWords.map((line, li) => (
            <span key={li} className="kf-line" aria-hidden="true">
              {line.map((word, wi) => [
                wi > 0 ? " " : null,
                <span key={wi} className="kf-word">
                  {word.map((ch) => {
                    const i = gi++;
                    return (
                      <span key={i} className="kf-l" data-i={i} ref={(el) => void (els.current[i] = el)}>
                        {ch}
                      </span>
                    );
                  })}
                </span>,
              ])}
            </span>
          ))}
          <svg ref={sel} className="kf-sel" aria-hidden="true" />
        </h1>
      </div>

      <div className="kf-hero-foot">
        <p className="kf-headline">{headline}</p>
        <GraphEditor idBase="kf-hero-ge" />
      </div>

      <div className="kf-tl">
        <button type="button" className="kf-tl-play" onClick={togglePlay} aria-label={playing ? "Pause the animation" : "Play the animation"} data-cursor={playing ? "Pause" : "Play"}>
          {playing ? (
            <svg viewBox="0 0 12 12" aria-hidden="true">
              <rect x="2" y="1.5" width="2.6" height="9" />
              <rect x="7.4" y="1.5" width="2.6" height="9" />
            </svg>
          ) : (
            <svg viewBox="0 0 12 12" aria-hidden="true">
              <path d="M3 1.5v9l7.5-4.5z" />
            </svg>
          )}
        </button>
        <span ref={studyLabel} className="kf-tl-study">
          Hold
        </span>
        <div
          ref={track}
          className="kf-tl-track"
          role="slider"
          tabIndex={0}
          aria-label="Comp timeline"
          aria-valuemin={0}
          aria-valuemax={Math.round(sched.total * 10) / 10}
          aria-valuenow={0}
          onPointerDown={onTrackDown}
          onPointerMove={onTrackMove}
          onPointerUp={onTrackUp}
          onPointerCancel={onTrackUp}
          onKeyDown={onTrackKey}
          data-cursor="Scrub"
        >
          {sched.slots.map((sl, i) => (
            <span
              key={sl.study.key}
              className="kf-tl-bar"
              style={{
                left: `${(sl.start / sched.total) * 100}%`,
                width: `${(sl.length / sched.total) * 100}%`,
              }}
            >
              <em>{`${String(i + 1).padStart(2, "0")} ${sl.study.name}`}</em>
            </span>
          ))}
          {keys.map((k, j) => (
            <span key={j} ref={(el) => void (diamonds.current[j] = el)} className="kf-tl-key" style={{ left: `${(k.t / sched.total) * 100}%` }} />
          ))}
          <span ref={head} className="kf-tl-head" />
        </div>
        <span ref={tc} className="kf-tl-tc">
          00:00:00:00
        </span>
        <span className="kf-tl-fps">24 fps</span>
      </div>
    </section>
  );
}

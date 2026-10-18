"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent, type PointerEvent } from "react";
import { reducedMotion, visibleLoop } from "../motion-utils";
import { DEFAULT_CURVE, PRESETS, X_RANGE, Y_RANGE, bezier, cssCurve, curveStore, presetOf, type Curve } from "./ease";

/**
 * A working graph editor: the value graph of the site's easing curve, with
 * both Bezier handles draggable (mouse, touch, or arrow keys). Whatever the
 * visitor makes here drives every animation on the page.
 *
 * Plot space: x 0..1 maps to 24..176, value 0..1 maps to 148..52, so the
 * handles can overshoot above 1 and below 0 the way they do in After Effects.
 */
const X0 = 24, XW = 152, Y0 = 148, YH = 96;
const px = (x: number) => X0 + x * XW;
const py = (y: number) => Y0 - y * YH;

export function useCurve(): Curve {
  return useSyncExternalStore(curveStore.subscribe, curveStore.get, () => DEFAULT_CURVE);
}

export function GraphEditor({ idBase, compact = false }: { idBase: string; compact?: boolean }) {
  const curve = useCurve();
  const svg = useRef<SVGSVGElement>(null);
  const ball = useRef<HTMLSpanElement>(null);
  const dot = useRef<SVGCircleElement>(null);
  const [drag, setDrag] = useState<0 | 1 | 2>(0);
  const [copied, setCopied] = useState(false);
  const [x1, y1, x2, y2] = curve;
  const preset = presetOf(curve);

  // The preview: a ball crossing a track and a dot riding the curve, both on the current ease.
  useEffect(() => {
    const host = svg.current?.closest(".kf-ge");
    if (!host || reducedMotion()) return;
    const f = bezier(curve);
    const PERIOD = 2.2, MOVE = 1.3;
    let start = performance.now();
    return visibleLoop(host, (now) => {
      const t = ((now - start) / 1000) % PERIOD;
      const u = Math.min(1, t / MOVE);
      const v = f(u);
      if (ball.current) ball.current.style.transform = `translateX(${(v * 100).toFixed(2)}%)`;
      if (dot.current) {
        dot.current.setAttribute("cx", String(px(u)));
        dot.current.setAttribute("cy", String(py(v)));
      }
      if (now - start > 1e7) start = now;
    });
  }, [curve]);

  const toPlot = (e: PointerEvent) => {
    const m = svg.current!.getScreenCTM();
    if (!m) return null;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    return { x: (p.x - X0) / XW, y: (Y0 - p.y) / YH };
  };
  const move = (h: 1 | 2, x: number, y: number) => {
    const c: [number, number, number, number] = [...curve];
    c[h === 1 ? 0 : 2] = x;
    c[h === 1 ? 1 : 3] = y;
    curveStore.set(c);
  };
  const down = (h: 1 | 2) => (e: PointerEvent<SVGElement>) => {
    e.preventDefault();
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    setDrag(h);
  };
  const onMove = (e: PointerEvent<SVGSVGElement>) => {
    if (!drag) return;
    const p = toPlot(e);
    if (p) move(drag, p.x, p.y);
  };
  const key = (h: 1 | 2) => (e: KeyboardEvent) => {
    const step = e.shiftKey ? 0.1 : 0.01;
    const [hx, hy] = h === 1 ? [x1, y1] : [x2, y2];
    const d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] }[e.key];
    if (!d) return;
    e.preventDefault();
    move(h, hx + d[0], hy + d[1]);
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(cssCurve(curve));
      setCopied(true);
      setTimeout(() => setCopied(false), 1400);
    } catch {}
  };

  const handle = (h: 1 | 2, hx: number, hy: number, ax: number, ay: number) => (
    <g className={`kf-ge-h ${drag === h ? "is-drag" : ""}`}>
      <line x1={px(ax)} y1={py(ay)} x2={px(hx)} y2={py(hy)} />
      <circle
        className="kf-ge-hit"
        cx={px(hx)}
        cy={py(hy)}
        r={16}
        tabIndex={0}
        role="slider"
        aria-label={h === 1 ? "Outgoing handle" : "Incoming handle"}
        aria-valuemin={Y_RANGE[0]}
        aria-valuemax={Y_RANGE[1]}
        aria-valuenow={Math.round(hy * 100) / 100}
        aria-valuetext={`time ${hx.toFixed(2)}, value ${hy.toFixed(2)}`}
        onPointerDown={down(h)}
        onKeyDown={key(h)}
      />
      <circle className="kf-ge-knob" cx={px(hx)} cy={py(hy)} r={5} />
    </g>
  );

  return (
    <div className={`kf-ge ${compact ? "kf-ge--compact" : ""}`}>
      <div className="kf-ge-head">
        <span>Graph editor</span>
        <button type="button" className="kf-ge-val" onClick={copy} title="Copy as CSS" data-cursor="Copy">
          {copied ? "Copied" : cssCurve(curve)}
        </button>
      </div>
      <div className="kf-ge-body">
        <svg
          ref={svg}
          className="kf-ge-plot"
          viewBox="0 -12 200 224"
          onPointerMove={onMove}
          onPointerUp={() => setDrag(0)}
          onPointerCancel={() => setDrag(0)}
          data-cursor="Drag"
        >
          {[0.25, 0.5, 0.75].map((g) => (
            <g key={g} className="kf-ge-grid">
              <line x1={px(g)} y1={py(Y_RANGE[1])} x2={px(g)} y2={py(Y_RANGE[0])} />
              <line x1={px(X_RANGE[0])} y1={py(g)} x2={px(X_RANGE[1])} y2={py(g)} />
            </g>
          ))}
          <line className="kf-ge-axis" x1={px(0)} y1={py(0)} x2={px(1)} y2={py(0)} />
          <line className="kf-ge-axis" x1={px(0)} y1={py(1)} x2={px(1)} y2={py(1)} />
          <text className="kf-ge-lab" x={4} y={py(1) + 3}>1</text>
          <text className="kf-ge-lab" x={4} y={py(0) + 3}>0</text>
          <path className="kf-ge-curve" d={`M${px(0)} ${py(0)} C${px(x1)} ${py(y1)} ${px(x2)} ${py(y2)} ${px(1)} ${py(1)}`} />
          <rect className="kf-ge-key" x={px(0) - 4} y={py(0) - 4} width={8} height={8} transform={`rotate(45 ${px(0)} ${py(0)})`} />
          <rect className="kf-ge-key" x={px(1) - 4} y={py(1) - 4} width={8} height={8} transform={`rotate(45 ${px(1)} ${py(1)})`} />
          {handle(1, x1, y1, 0, 0)}
          {handle(2, x2, y2, 1, 1)}
          <circle ref={dot} className="kf-ge-dot" cx={px(0)} cy={py(0)} r={3} />
        </svg>
        <div className="kf-ge-side">
          <div className="kf-ge-track" aria-hidden="true">
            <span ref={ball} className="kf-ge-rail">
              <i className="kf-ge-ball" />
            </span>
          </div>
          <div className="kf-ge-presets" role="group" aria-label="Easing presets">
            {PRESETS.map((p) => (
              <button
                key={p.key}
                id={`${idBase}-${p.key}`}
                type="button"
                aria-pressed={preset?.key === p.key}
                onClick={() => curveStore.set(p.curve)}
              >
                {p.name}
              </button>
            ))}
          </div>
        </div>
      </div>
      {!compact && <p className="kf-ge-note">Every animation on this site runs on this curve. Drag a handle to change it.</p>}
    </div>
  );
}

/** A tiny live drawing of the current curve, for the header button. */
export function CurveGlyph() {
  const [x1, y1, x2, y2] = useCurve();
  const m = (x: number) => 3 + x * 18, n = (y: number) => 19 - y * 14;
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="kf-glyph">
      <path d={`M${m(0)} ${n(0)} C${m(x1)} ${n(y1)} ${m(x2)} ${n(y2)} ${m(1)} ${n(1)}`} />
    </svg>
  );
}

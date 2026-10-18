/**
 * The curve behind every animation on a Keyframe site.
 *
 * A cubic Bezier easing (the same four numbers as CSS cubic-bezier() and an
 * After Effects graph editor), solved exactly, plus a tiny shared store: the
 * visitor bends the curve in the graph editor and every animation on the
 * page, canvas or CSS, picks it up at once. The CSS side reads --kf-ease.
 */

export type Curve = readonly [number, number, number, number];

export const PRESETS: { key: string; name: string; curve: Curve }[] = [
  { key: "expo", name: "Expo", curve: [0.87, 0, 0.13, 1] },
  { key: "easy", name: "Easy ease", curve: [0.33, 0, 0.67, 1] },
  { key: "overshoot", name: "Overshoot", curve: [0.34, 1.56, 0.64, 1] },
  { key: "linear", name: "Linear", curve: [0, 0, 1, 1] },
];

export const DEFAULT_CURVE: Curve = PRESETS[0].curve;

/** x stays inside 0..1 (time can't run backwards); y may overshoot, as in a graph editor. */
export const X_RANGE: [number, number] = [0, 1];
export const Y_RANGE: [number, number] = [-0.6, 1.6];

export const cssCurve = (c: Curve) => `cubic-bezier(${c.map((n) => +n.toFixed(3)).join(", ")})`;

/**
 * Returns f(t) for a unit cubic Bezier from (0,0) to (1,1) through the two
 * handles. Solves x(s) = t for the curve parameter s with Newton's method,
 * falling back to bisection where the slope is flat, then returns y(s).
 * Accurate to ~1e-6, which is far below a pixel at any size we draw.
 */
export function bezier([x1, y1, x2, y2]: Curve): (t: number) => number {
  if (x1 === y1 && x2 === y2) return (t) => t;
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
  const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
  const sx = (s: number) => ((ax * s + bx) * s + cx) * s;
  const sy = (s: number) => ((ay * s + by) * s + cy) * s;
  const dx = (s: number) => (3 * ax * s + 2 * bx) * s + cx;
  const solve = (t: number) => {
    let s = t;
    for (let i = 0; i < 8; i++) {
      const err = sx(s) - t;
      if (Math.abs(err) < 1e-7) return s;
      const d = dx(s);
      if (Math.abs(d) < 1e-6) break;
      s -= err / d;
    }
    let lo = 0, hi = 1;
    s = t;
    for (let i = 0; i < 40; i++) {
      const v = sx(s);
      if (Math.abs(v - t) < 1e-7) break;
      if (v < t) lo = s;
      else hi = s;
      s = (lo + hi) / 2;
    }
    return s;
  };
  return (t) => (t <= 0 ? 0 : t >= 1 ? 1 : sy(solve(t)));
}

export function sameCurve(a: Curve, b: Curve) {
  return a.every((n, i) => Math.abs(n - b[i]) < 1e-3);
}

export function presetOf(c: Curve) {
  return PRESETS.find((p) => sameCurve(p.curve, c)) ?? null;
}

export function clampCurve([x1, y1, x2, y2]: Curve): Curve {
  const cx = (n: number) => Math.min(X_RANGE[1], Math.max(X_RANGE[0], n));
  const cy = (n: number) => Math.min(Y_RANGE[1], Math.max(Y_RANGE[0], n));
  return [cx(x1), cy(y1), cx(x2), cy(y2)];
}

/* ---------- Shared store ---------- */

const KEY = "kf-curve";
let current: Curve = DEFAULT_CURVE;
let fn = bezier(current);
let loaded = false;
const subs = new Set<(c: Curve) => void>();

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const v = JSON.parse(sessionStorage.getItem(KEY) ?? "null");
    if (Array.isArray(v) && v.length === 4 && v.every((n) => typeof n === "number" && Number.isFinite(n))) {
      current = clampCurve(v as unknown as Curve);
      fn = bezier(current);
    }
  } catch {}
  paint();
}

/** Mirrors the curve into CSS so transitions and view transitions use it too. */
function paint() {
  if (typeof document === "undefined") return;
  const v = cssCurve(current);
  document.documentElement.style.setProperty("--kf-ease", v);
  document.querySelectorAll<HTMLElement>(".tpl-kf").forEach((el) => el.style.setProperty("--kf-ease", v));
}

export const curveStore = {
  get(): Curve {
    load();
    return current;
  },
  /** The solved easing function for the current curve. */
  ease(t: number) {
    load();
    return fn(t);
  },
  set(c: Curve) {
    load();
    current = clampCurve(c);
    fn = bezier(current);
    paint();
    try {
      sessionStorage.setItem(KEY, JSON.stringify(current));
    } catch {}
    subs.forEach((s) => s(current));
  },
  subscribe(cb: (c: Curve) => void) {
    load();
    subs.add(cb);
    return () => {
      subs.delete(cb);
    };
  },
};

/**
 * Timing for a Keyframe site: one frame clock and one curve.
 *
 * Every duration is a whole number of frames at 24 fps, and every move runs
 * on one easing curve (a cubic Bezier, the same four numbers as CSS
 * cubic-bezier() and an After Effects graph editor, solved exactly). The
 * visitor can switch the curve from the footer; the choice is kept for the
 * session and mirrored into CSS custom properties, so CSS transitions, view
 * transitions and script-driven motion all change together.
 *
 * "On twos" is the curve held for two frames at a time, like drawn
 * animation. CSS gets it as a stepped linear() easing per duration, scripts
 * get it through quantize().
 */

export type Curve = readonly [number, number, number, number];
export type Preset = { key: string; name: string; curve: Curve; twos?: boolean };

export const PRESETS: Preset[] = [
  { key: "expo", name: "Expo out", curve: [0.16, 1, 0.3, 1] },
  { key: "ease", name: "Ease out", curve: [0.33, 1, 0.68, 1] },
  { key: "back", name: "Back out", curve: [0.34, 1.56, 0.64, 1] },
  { key: "linear", name: "Linear", curve: [0, 0, 1, 1] },
  { key: "twos", name: "On twos", curve: [0.16, 1, 0.3, 1], twos: true },
];

export const DEFAULT_PRESET = PRESETS[0];

export const FPS = 24;

/** The frame lengths the site uses: hovers and fades, the menu, filters and morphs, longer moves, the name. */
export const DURATIONS = [6, 9, 12, 18, 24] as const;

/** n frames at 24 fps, in milliseconds. */
export const frames = (n: number) => Math.round((n * 1000) / FPS);

export const cssCurve = (c: Curve) => `cubic-bezier(${c.map((n) => +n.toFixed(3)).join(", ")})`;

/**
 * Returns f(t) for a unit cubic Bezier from (0,0) to (1,1) through the two
 * handles. Solves x(s) = t for the curve parameter s with Newton's method,
 * falling back to bisection where the slope is flat, then returns y(s).
 * Accurate to ~1e-6, which is far below a pixel at any size we draw.
 */
export function bezier([x1, y1, x2, y2]: Curve): (t: number) => number {
  if (x1 === y1 && x2 === y2) return (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t);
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

/** Progress t of a move n frames long, held for two frames at a time (t = 1 stays 1). */
export function quantize(t: number, n: number) {
  if (t >= 1) return 1;
  const steps = Math.max(1, Math.floor(n / 2));
  return Math.floor(Math.max(0, t) * steps) / steps;
}

const pct = (v: number) => `${+(v * 100).toFixed(3)}%`;

/**
 * The CSS easing for a move n frames long. Smooth presets are their
 * cubic-bezier(); On twos becomes a linear() easing that holds each drawing
 * for two frames (the first drawing too, as real animation on twos does), or
 * plain steps() where a browser lacks linear().
 */
export function cssEase(p: Preset, n: number, hasLinear = true) {
  if (!p.twos) return cssCurve(p.curve);
  const steps = Math.max(1, Math.floor(n / 2));
  if (!hasLinear) return `steps(${steps}, end)`;
  const f = bezier(p.curve);
  const stops = Array.from({ length: steps }, (_, i) => `${+f(i / steps).toFixed(4)} ${pct(i / steps)} ${pct((i + 1) / steps)}`);
  return `linear(${stops.join(", ")}, 1 100%)`;
}

/* ---------- Shared store ---------- */

const KEY = "kf-timing";
let current: Preset = DEFAULT_PRESET;
let fn = bezier(current.curve);
let loaded = false;
const subs = new Set<(p: Preset) => void>();

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const p = PRESETS.find((x) => x.key === sessionStorage.getItem(KEY));
    if (p) {
      current = p;
      fn = bezier(p.curve);
    }
  } catch {}
  paint();
}

/**
 * Mirrors the timing into CSS: --kf-ease (a 12 frame move), --kf-e6 to
 * --kf-e24 for each length, and --kf-curve, the smooth curve for motion tied
 * to scroll (scroll is continuous, so it is never stepped). Set on each site
 * root and on <html>, where the view transition pseudo-elements read it.
 */
function paint() {
  if (typeof document === "undefined") return;
  const lin = typeof CSS !== "undefined" && CSS.supports("transition-timing-function", "linear(0, 1)");
  const props: [string, string][] = [["--kf-ease", cssEase(current, 12, lin)], ["--kf-curve", cssCurve(current.curve)], ...DURATIONS.map((n) => [`--kf-e${n}`, cssEase(current, n, lin)] as [string, string])];
  [document.documentElement, ...document.querySelectorAll<HTMLElement>(".tpl-kf")].forEach((el) => props.forEach(([k, v]) => el.style.setProperty(k, v)));
}

export const timing = {
  get(): Preset {
    load();
    return current;
  },
  /** Eased progress for a move n frames long (n matters only on twos). */
  ease(t: number, n = 12) {
    load();
    return fn(current.twos ? quantize(t, n) : t);
  },
  /** The curve without the stepping of On twos, for motion tied to scroll. */
  smooth(t: number) {
    load();
    return fn(t);
  },
  /** The CSS easing string for a move n frames long, for the Web Animations API. */
  css(n = 12) {
    load();
    return cssEase(current, n, typeof CSS !== "undefined" && CSS.supports("transition-timing-function", "linear(0, 1)"));
  },
  set(key: string) {
    load();
    const p = PRESETS.find((x) => x.key === key);
    if (!p || p === current) return;
    current = p;
    fn = bezier(p.curve);
    paint();
    try {
      sessionStorage.setItem(KEY, p.key);
    } catch {}
    subs.forEach((s) => s(current));
  },
  /** Re-applies the CSS properties, for a site root that mounted after the first paint. */
  paint() {
    load();
    paint();
  },
  subscribe(cb: (p: Preset) => void) {
    load();
    subs.add(cb);
    return () => {
      subs.delete(cb);
    };
  },
};

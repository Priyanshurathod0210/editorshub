/**
 * Motion maths for the platform UI. Pure functions only: no DOM, no React,
 * so every curve and integrator here is unit-tested (tests/unit/motion.test.ts).
 *
 * Conventions: time is in seconds, distances in CSS pixels, progress in 0..1.
 */

export const clamp = (v: number, min = 0, max = 1) => (v < min ? min : v > max ? max : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const invLerp = (a: number, b: number, v: number) => (a === b ? (v < a ? 0 : 1) : (v - a) / (b - a));
export const remap = (v: number, a1: number, b1: number, a2: number, b2: number) => lerp(a2, b2, invLerp(a1, b1, v));

/** Progress of `p` through the sub-range [a, b], clamped. The workhorse of every scroll timeline. */
export const range = (p: number, a: number, b: number) => clamp(invLerp(a, b, p));

/**
 * Frame-rate independent exponential smoothing. `lambda` is responsiveness in
 * 1/s: the gap closes by a factor of e every 1/lambda seconds, whether the
 * display runs at 30, 60 or 144 Hz. (A per-frame `lerp(a, b, 0.1)` drifts
 * twice as fast on a 120 Hz screen; this does not.)
 */
export const damp = (a: number, b: number, lambda: number, dt: number) => lerp(a, b, 1 - Math.exp(-lambda * dt));

/** Equivalent `damp` lambda for a per-frame lerp factor tuned at 60 Hz. */
export const lambdaFromLerp = (factor: number, hz = 60) => -Math.log(1 - factor) * hz;

/**
 * cubic-bezier(x1, y1, x2, y2) exactly as CSS defines it: solve x(t) = x for
 * t with Newton's method, falling back to bisection, then return y(t).
 */
export function cubicBezier(x1: number, y1: number, x2: number, y2: number) {
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
  const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
  const sx = (t: number) => ((ax * t + bx) * t + cx) * t;
  const sy = (t: number) => ((ay * t + by) * t + cy) * t;
  const dx = (t: number) => (3 * ax * t + 2 * bx) * t + cx;
  const solve = (x: number) => {
    let t = x;
    for (let i = 0; i < 8; i++) {
      const err = sx(t) - x;
      if (Math.abs(err) < 1e-6) return t;
      const d = dx(t);
      if (Math.abs(d) < 1e-6) break;
      t -= err / d;
    }
    let lo = 0, hi = 1;
    t = x;
    while (lo < hi) {
      const v = sx(t);
      if (Math.abs(v - x) < 1e-6) return t;
      if (x > v) lo = t;
      else hi = t;
      t = (lo + hi) / 2;
      if (hi - lo < 1e-7) break;
    }
    return t;
  };
  return (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : sy(solve(x)));
}

export const ease = {
  linear: (t: number) => t,
  inQuad: (t: number) => t * t,
  outQuad: (t: number) => 1 - (1 - t) * (1 - t),
  inCubic: (t: number) => t * t * t,
  outCubic: (t: number) => 1 - Math.pow(1 - t, 3),
  inOutCubic: (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  outQuart: (t: number) => 1 - Math.pow(1 - t, 4),
  inOutQuart: (t: number) => (t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2),
  outQuint: (t: number) => 1 - Math.pow(1 - t, 5),
  outExpo: (t: number) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t)),
  inOutExpo: (t: number) =>
    t <= 0 ? 0 : t >= 1 ? 1 : t < 0.5 ? Math.pow(2, 20 * t - 10) / 2 : (2 - Math.pow(2, -20 * t + 10)) / 2,
  /** The house curve: a long, decisive deceleration (matches --ease-out in globals.css). */
  out: cubicBezier(0.16, 1, 0.3, 1),
  /** Symmetric move for things that travel and land (scroll-to, page transitions). */
  inOut: cubicBezier(0.65, 0, 0.35, 1),
};

export type SpringOptions = {
  /** Spring constant k. Higher is snappier. */
  stiffness?: number;
  /** Damping ratio: 1 is critical (no overshoot), below 1 overshoots. */
  ratio?: number;
  mass?: number;
  /** Below this distance and speed the spring snaps to rest. */
  precision?: number;
};

/**
 * A damped harmonic oscillator integrated with semi-implicit Euler at a fixed
 * internal step (1/240 s). Fixed sub-stepping keeps it stable and identical at
 * any frame rate, including a 100 ms hitch after a tab switch.
 */
export class Spring {
  value: number;
  target: number;
  velocity = 0;
  private k: number;
  private c: number;
  private m: number;
  private eps: number;
  private acc = 0;
  static readonly STEP = 1 / 240;

  constructor(value = 0, { stiffness = 170, ratio = 1, mass = 1, precision = 0.01 }: SpringOptions = {}) {
    this.value = this.target = value;
    this.k = stiffness;
    this.m = mass;
    this.c = 2 * ratio * Math.sqrt(stiffness * mass);
    this.eps = precision;
  }

  set(target: number) {
    this.target = target;
    return this;
  }

  /** Teleport: no motion, no velocity. */
  jump(value: number) {
    this.value = this.target = value;
    this.velocity = 0;
    this.acc = 0;
    return this;
  }

  /** Give the spring a kick (px/s), e.g. from a fling. */
  impulse(v: number) {
    this.velocity += v;
    return this;
  }

  get settled() {
    return Math.abs(this.target - this.value) < this.eps && Math.abs(this.velocity) < this.eps * 10;
  }

  /** Advance by dt seconds. Returns true while still moving. */
  step(dt: number) {
    if (this.settled) {
      this.value = this.target;
      this.velocity = 0;
      return false;
    }
    this.acc += Math.min(dt, 0.1);
    const h = Spring.STEP;
    while (this.acc >= h) {
      const a = (-this.k * (this.value - this.target) - this.c * this.velocity) / this.m;
      this.velocity += a * h;
      this.value += this.velocity * h;
      this.acc -= h;
    }
    return true;
  }
}

/** Wheel event deltas come in pixels, lines or pages; normalise to pixels. */
export function normalizeWheel(deltaY: number, deltaMode: number, pageHeight: number) {
  if (deltaMode === 1) return deltaY * (100 / 6); // one "line" is ~16.7px in every engine we tested
  if (deltaMode === 2) return deltaY * pageHeight;
  return deltaY;
}

/** Shortest signed angle difference a → b in degrees (for rotating highlights without spinning the long way). */
export function angleDelta(a: number, b: number) {
  return ((((b - a) % 360) + 540) % 360) - 180;
}

/** Deterministic pseudo-random generator from a string seed (stable layouts, no hydration drift). */
export function seeded(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

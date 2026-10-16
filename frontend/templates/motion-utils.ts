/**
 * Hand-rolled motion math shared by every template (no animation library).
 */
export const ease = {
  outExpo: (t: number) => (t === 1 ? 1 : 1 - Math.pow(2, -10 * t)),
  inOutCubic: (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  outBack: (t: number) => 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2),
  // Film-leader style: hold, then snap.
  snap: (t: number) => (t < 0.35 ? 0 : 1 - Math.pow(1 - (t - 0.35) / 0.65, 4)),
};

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));

export const reducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Critically damped spring toward a target; call step(dt) each frame. */
export function follower(initial = 0, stiffness = 90) {
  let x = initial, v = 0, target = initial;
  const w = Math.sqrt(stiffness), d = 2 * w;
  return {
    set: (t: number) => (target = t),
    get: () => x,
    jump: (t: number) => { x = target = t; v = 0; },
    step(dt: number) {
      const a = w * w * (target - x) - d * v;
      v += a * dt;
      x += v * dt;
      return x;
    },
  };
}

/** Deterministic pseudo-random from a string (stable layouts per project). */
export function seeded(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

/**
 * The landing page shows each sample site live in an iframe and pauses the
 * ones you aren't looking at by setting `data-paused` on the sample's <html>
 * (same origin). A paused page runs no loops.
 */
export const PAUSE_ATTR = "data-paused";
const paused = () => document.documentElement.hasAttribute(PAUSE_ATTR);

/**
 * requestAnimationFrame loop that only runs while `el` is on screen, the
 * tab is visible and the page isn't paused (see PAUSE_ATTR). Returns a stop
 * function.
 */
export function visibleLoop(el: Element, frame: (t: number) => void) {
  let raf = 0, on = false;
  const tick = (t: number) => {
    frame(t);
    raf = on ? requestAnimationFrame(tick) : 0;
  };
  const start = () => {
    if (on || document.hidden || paused()) return;
    on = true;
    raf = requestAnimationFrame(tick);
  };
  const stop = () => {
    on = false;
    cancelAnimationFrame(raf);
    raf = 0;
  };
  let inView = false;
  const io = new IntersectionObserver(([e]) => {
    inView = e.isIntersecting;
    if (inView) start();
    else stop();
  });
  io.observe(el);
  const vis = () => (document.hidden || paused() ? stop() : inView && start());
  document.addEventListener("visibilitychange", vis);
  const mo = new MutationObserver(vis);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: [PAUSE_ATTR] });
  return () => {
    stop();
    io.disconnect();
    mo.disconnect();
    document.removeEventListener("visibilitychange", vis);
  };
}

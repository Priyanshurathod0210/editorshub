/**
 * One requestAnimationFrame loop for the whole page.
 *
 * Every animated thing on a platform page (smooth scroll, scroll scenes, the
 * cursor, the light that shades icons and glass) subscribes here instead of
 * running its own loop. Each frame runs in three phases so DOM reads never
 * interleave with writes (no forced layouts mid-frame):
 *
 *   read   → measure (getBoundingClientRect, scroll position)
 *   update → integrate springs, compute progress
 *   write  → set styles and CSS custom properties
 *
 * The loop sleeps when nobody is subscribed and while the tab is hidden, so an
 * idle page costs nothing.
 */

export type Phase = "read" | "update" | "write";
export type FrameFn = (time: number, dt: number) => void;

const ORDER: Phase[] = ["read", "update", "write"];
const subs: Record<Phase, Set<FrameFn>> = { read: new Set(), update: new Set(), write: new Set() };
const once: Record<Phase, Set<FrameFn>> = { read: new Set(), update: new Set(), write: new Set() };

let raf = 0;
let last = 0;
let now = 0;
let visibilityBound = false;
let inFrame = false;

function size() {
  let n = 0;
  for (const p of ORDER) n += subs[p].size + once[p].size;
  return n;
}

// One faulty subscriber must not stop every other animation on the page.
function run(fn: FrameFn, t: number, dt: number) {
  try {
    fn(t, dt);
  } catch (e) {
    queueMicrotask(() => {
      throw e;
    });
  }
}

function frame(t: number) {
  raf = 0;
  inFrame = true;
  // Clamp dt: a backgrounded tab or a long task must not fling springs.
  const dt = last ? Math.min((t - last) / 1000, 1 / 15) : 1 / 60;
  last = t;
  now = t;
  for (const p of ORDER) {
    for (const fn of subs[p]) run(fn, t, dt);
    if (once[p].size) {
      const batch = [...once[p]];
      once[p].clear();
      for (const fn of batch) run(fn, t, dt);
    }
  }
  inFrame = false;
  if (size() > 0 && !document.hidden) raf = requestAnimationFrame(frame);
  else last = 0;
}

function wake() {
  if (typeof window === "undefined") return;
  if (!visibilityBound) {
    visibilityBound = true;
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        cancelAnimationFrame(raf);
        raf = 0;
        last = 0;
      } else wake();
    });
  }
  // Inside a frame the loop reschedules itself at the end; don't double-book.
  if (!raf && !inFrame && !document.hidden && size() > 0) raf = requestAnimationFrame(frame);
}

export const ticker = {
  /** Run `fn` every frame in `phase` until the returned function is called. */
  add(fn: FrameFn, phase: Phase = "update") {
    subs[phase].add(fn);
    wake();
    return () => {
      subs[phase].delete(fn);
    };
  },
  /** Run `fn` once, on the next frame, in `phase`. Deduplicated by identity. */
  once(fn: FrameFn, phase: Phase = "write") {
    once[phase].add(fn);
    wake();
  },
  /** Timestamp (ms) of the frame in progress, or of the last one. */
  get time() {
    return now;
  },
};

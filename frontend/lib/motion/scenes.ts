/**
 * Scroll scenes: map the page's scroll position onto a 0..1 progress per
 * element, and hand that progress to an update function.
 *
 * Layout is measured once (and again only when something actually resizes),
 * never per frame: per frame we only do arithmetic on cached offsets. That is
 * what keeps a page with a dozen scroll-driven pieces at a steady frame rate.
 *
 * A scene is defined by two edges, each "element fraction meets viewport
 * fraction":
 *
 *   start { el: 0, vp: 1 }  element top reaches the viewport bottom
 *   end   { el: 1, vp: 0 }  element bottom leaves the viewport top
 *
 * For a pinned (position: sticky) section, register the tall track that holds
 * the sticky stage, with start { el: 0, vp: 0 } and end { el: 1, vp: 1 }: the
 * progress then runs exactly while the stage is stuck.
 *
 * Register untransformed elements (tracks, sections). Measuring something we
 * are also translating would feed the animation back into its own input.
 */
import { getScroll, type ScrollState } from "./scroll";
import { ticker } from "./ticker";
import { clamp } from "./math";

export type Edge = { el: number; vp: number };

export const EDGES = {
  /** Visible at all: from entering at the bottom to leaving at the top. */
  through: { start: { el: 0, vp: 1 }, end: { el: 1, vp: 0 } },
  /** Pinned track: while a sticky child is stuck. */
  pinned: { start: { el: 0, vp: 0 }, end: { el: 1, vp: 1 } },
  /** Entering: from top at viewport bottom until top reaches viewport top. */
  enter: { start: { el: 0, vp: 1 }, end: { el: 0, vp: 0 } },
} as const;

export type SceneUpdate = (progress: number, scroll: ScrollState) => void;

export type SceneOptions = {
  start?: Edge;
  end?: Edge;
  /** Called with every progress change (and once on registration). */
  update: SceneUpdate;
};

/** Pure: convert a measured element box into the scroll range of a scene. */
export function sceneRange(top: number, height: number, vh: number, start: Edge, end: Edge) {
  const a = top + start.el * height - start.vp * vh;
  let b = top + end.el * height - end.vp * vh;
  if (b <= a) b = a + 1;
  return { a, b };
}

type Scene = {
  el: HTMLElement;
  start: Edge;
  end: Edge;
  update: SceneUpdate;
  a: number;
  b: number;
  p: number;
};

const scenes = new Set<Scene>();
let unsubScroll: (() => void) | null = null;
let ro: ResizeObserver | null = null;
let remeasureQueued = false;

function measure(s: Scene, scrollY: number, vh: number) {
  const r = s.el.getBoundingClientRect();
  const { a, b } = sceneRange(r.top + scrollY, r.height, vh, s.start, s.end);
  s.a = a;
  s.b = b;
}

function apply(s: Scene, state: ScrollState, force = false) {
  const p = clamp((state.y - s.a) / (s.b - s.a));
  // Skip work for scenes resting at either end, and for sub-pixel jitter.
  if (!force && Math.abs(p - s.p) < 1e-4) return;
  s.p = p;
  s.update(p, state);
}

function onScroll(state: ScrollState) {
  for (const s of scenes) apply(s, state);
}

function remeasureAll() {
  remeasureQueued = false;
  const scroll = getScroll();
  const { y, vh } = scroll.state;
  for (const s of scenes) measure(s, window.scrollY ?? y, vh);
  scroll.refresh();
  for (const s of scenes) apply(s, scroll.state, true);
}

/** Re-measure every scene on the next frame (batched: many calls, one measure). */
export function queueRemeasure() {
  if (remeasureQueued || typeof window === "undefined") return;
  remeasureQueued = true;
  ticker.once(remeasureAll, "read");
}

function ensure() {
  if (unsubScroll) return;
  const scroll = getScroll();
  unsubScroll = scroll.on(onScroll);
  ro = new ResizeObserver(queueRemeasure);
  ro.observe(document.body);
  window.addEventListener("resize", queueRemeasure);
  // Web fonts change line heights after first paint.
  document.fonts?.ready.then(queueRemeasure).catch(() => {});
  window.addEventListener("load", queueRemeasure, { once: true });
}

/**
 * Register a scroll scene. Measures and runs `update` synchronously so the
 * first paint is already in the right state. Returns an unregister function.
 */
export function addScene(el: HTMLElement, { start = EDGES.through.start, end = EDGES.through.end, update }: SceneOptions) {
  ensure();
  const scroll = getScroll();
  const s: Scene = { el, start, end, update, a: 0, b: 1, p: -1 };
  measure(s, window.scrollY, scroll.state.vh || window.innerHeight);
  scenes.add(s);
  ro?.observe(el);
  apply(s, { ...scroll.state, y: window.scrollY }, true);
  return () => {
    scenes.delete(s);
    ro?.unobserve(el);
    if (scenes.size === 0) {
      unsubScroll?.();
      unsubScroll = null;
      ro?.disconnect();
      ro = null;
      window.removeEventListener("resize", queueRemeasure);
    }
  };
}

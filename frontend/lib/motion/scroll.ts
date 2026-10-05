/**
 * The page scroll engine: one source of truth for "where are we and how fast
 * are we going", plus optional inertial wheel smoothing.
 *
 * Design choices, in order of importance:
 *
 * 1. The document still scrolls natively. We never wrap the page in a
 *    translated container, so position: sticky, anchor links, find-in-page,
 *    the scrollbar, keyboard scrolling, focus scrolling and screen readers all
 *    keep working. Smoothing only intercepts mouse-wheel input and then drives
 *    window.scrollTo() from the shared ticker.
 * 2. Touch, keyboard, scrollbar drags and anything else stay native. If any of
 *    them moves the page while we are animating, we notice the mismatch and
 *    hand control back immediately instead of fighting the user.
 * 3. Smoothing is frame-rate independent (exponential damping in 1/s), so a
 *    120 Hz display feels the same as a 60 Hz one.
 * 4. Nested scrollers (a table, a code block, a modal list) receive the wheel
 *    natively when they can still scroll in that direction.
 * 5. prefers-reduced-motion and coarse pointers disable smoothing entirely.
 *
 * Scroll state (position, velocity, direction) is published to subscribers on
 * the shared ticker every frame the page moves, whichever input moved it.
 */
import { ticker } from "./ticker";
import { clamp, damp, ease, normalizeWheel } from "./math";

export type ScrollState = {
  /** Current scroll position in px. */
  y: number;
  /** Smoothed velocity in px/s (positive = down). */
  velocity: number;
  direction: 1 | -1;
  /** Maximum scroll position. */
  limit: number;
  /** y / limit. */
  progress: number;
  /** Stable viewport size (ignores mobile URL-bar resizes). */
  vw: number;
  vh: number;
};

export type ScrollToOptions = {
  offset?: number;
  /** Seconds. Defaults to a distance-based duration. */
  duration?: number;
  immediate?: boolean;
  onComplete?: () => void;
};

type Listener = (s: ScrollState) => void;

type SmoothOptions = {
  /** Responsiveness in 1/s. ~9 feels weighted but never laggy. */
  lambda: number;
  wheelMultiplier: number;
};

const DEFAULTS: SmoothOptions = { lambda: 9.5, wheelMultiplier: 1 };

function canScrollNatively(path: EventTarget[], dy: number) {
  for (const t of path) {
    if (!(t instanceof HTMLElement)) continue;
    if (t === document.body || t === document.documentElement) return false;
    if (t.dataset.scrollNative !== undefined) return true;
    if (t.scrollHeight <= t.clientHeight + 1) continue;
    const oy = getComputedStyle(t).overflowY;
    if (oy !== "auto" && oy !== "scroll" && oy !== "overlay") continue;
    if (dy > 0 ? t.scrollTop + t.clientHeight < t.scrollHeight - 1 : t.scrollTop > 0) return true;
  }
  return false;
}

export class ScrollEngine {
  readonly state: ScrollState = { y: 0, velocity: 0, direction: 1, limit: 0, progress: 0, vw: 0, vh: 0 };

  private listeners = new Set<Listener>();
  private opts: SmoothOptions = DEFAULTS;
  private smooth = false;
  private locks = 0;

  private animating = false;
  private current = 0;
  private target = 0;
  private lastSet = -1;
  private tween: { from: number; to: number; start: number; dur: number; done?: () => void } | null = null;

  private prevY = 0;
  private idleFrames = 0;
  private unsubFrame: (() => void) | null = null;
  private ro: ResizeObserver | null = null;
  private teardown: (() => void)[] = [];

  constructor() {
    if (typeof window === "undefined") return;
    this.measureViewport(true);
    this.current = this.target = this.prevY = this.state.y = window.scrollY;
    this.updateLimit();

    const onScroll = () => {
      const y = window.scrollY;
      if (this.animating) {
        // Someone else (scrollbar, keyboard, find-in-page, focus) moved the
        // page mid-animation: stop and follow them.
        if (Math.abs(y - this.lastSet) > 2) this.stopAnimation(y);
      } else {
        this.current = this.target = y;
      }
      this.kick();
    };
    const onResize = () => {
      this.measureViewport(false);
      this.updateLimit();
      this.kick();
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);
    this.ro = new ResizeObserver(() => {
      this.updateLimit();
      this.kick();
    });
    this.ro.observe(document.body);
    this.teardown.push(
      () => window.removeEventListener("scroll", onScroll),
      () => window.removeEventListener("resize", onResize),
      () => this.ro?.disconnect(),
    );
  }

  /* ---------------------------------------------------------------- state */

  on(fn: Listener) {
    this.listeners.add(fn);
    fn(this.state);
    return () => {
      this.listeners.delete(fn);
    };
  }

  get isSmooth() {
    return this.smooth;
  }

  /** Recompute the stable viewport. Mobile browsers resize innerHeight as the URL bar slides; ignore those. */
  private measureViewport(force: boolean) {
    const w = window.innerWidth, h = window.innerHeight;
    const coarse = window.matchMedia("(pointer: coarse)").matches;
    const widthChanged = w !== this.state.vw;
    const smallHeightChange = Math.abs(h - this.state.vh) < 160;
    if (force || widthChanged || !coarse || !smallHeightChange) {
      this.state.vw = w;
      this.state.vh = h;
    }
  }

  private updateLimit() {
    const limit = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    this.state.limit = limit;
    this.target = clamp(this.target, 0, limit);
  }

  /** Make sure the frame loop is running; it stops itself once the page is still. */
  private kick() {
    this.idleFrames = 0;
    if (!this.unsubFrame) this.unsubFrame = ticker.add(this.frame, "update");
  }

  private frame = (time: number, dt: number) => {
    let y: number;
    if (this.animating) {
      if (this.tween) {
        const tw = this.tween;
        const k = clamp((time - tw.start) / 1000 / tw.dur);
        this.current = tw.from + (tw.to - tw.from) * ease.inOut(k);
        if (k >= 1) {
          this.current = tw.to;
          this.tween = null;
          this.animating = false;
          tw.done?.();
        }
      } else {
        this.current = damp(this.current, this.target, this.opts.lambda, dt);
        if (Math.abs(this.target - this.current) < 0.4) {
          this.current = this.target;
          this.animating = false;
        }
      }
      y = this.current;
      this.lastSet = y;
      window.scrollTo(0, y);
    } else {
      y = window.scrollY;
    }

    const s = this.state;
    const instant = dt > 0 ? (y - this.prevY) / dt : 0;
    s.velocity = damp(s.velocity, instant, 14, dt);
    if (Math.abs(s.velocity) < 0.5) s.velocity = 0;
    if (y !== this.prevY) s.direction = y > this.prevY ? 1 : -1;
    const moved = y !== s.y || s.velocity !== 0;
    s.y = y;
    s.progress = s.limit > 0 ? clamp(y / s.limit) : 0;
    this.prevY = y;

    if (moved) {
      this.idleFrames = 0;
      for (const fn of this.listeners) fn(s);
    } else if (!this.animating && ++this.idleFrames > 3) {
      this.unsubFrame?.();
      this.unsubFrame = null;
    }
  };

  /** Emit the current state to every listener now (e.g. after a re-measure). */
  refresh() {
    this.updateLimit();
    for (const fn of this.listeners) fn(this.state);
  }

  /* ------------------------------------------------------------ smoothing */

  private onWheel = (e: WheelEvent) => {
    if (e.ctrlKey || e.defaultPrevented) return; // pinch-zoom, or someone else handled it
    if (this.locks > 0) {
      e.preventDefault();
      return;
    }
    const vh = this.state.vh || window.innerHeight;
    const dy = normalizeWheel(e.deltaY, e.deltaMode, vh);
    const dx = normalizeWheel(e.deltaX, e.deltaMode, vh);
    if (Math.abs(dx) > Math.abs(dy)) return; // sideways gesture: let horizontal scrollers have it
    if (canScrollNatively(e.composedPath(), dy)) return;
    e.preventDefault();
    if (!this.animating || this.tween) {
      this.current = window.scrollY;
      this.target = this.current;
      this.tween = null;
    }
    this.target = clamp(this.target + dy * this.opts.wheelMultiplier, 0, this.state.limit);
    this.animating = true;
    this.kick();
  };

  private onClick = (e: MouseEvent) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
    if (!a || (a.target && a.target !== "_self") || a.hasAttribute("download")) return;
    const url = new URL(a.href, location.href);
    if (url.origin !== location.origin || url.pathname !== location.pathname || !url.hash) return;
    const el = document.getElementById(decodeURIComponent(url.hash.slice(1)));
    if (!el) return;
    e.preventDefault();
    history.pushState(null, "", url.hash);
    this.scrollTo(el, {
      onComplete: () => {
        // Move focus for keyboard and screen-reader users without a second jump.
        if (!el.hasAttribute("tabindex")) el.setAttribute("tabindex", "-1");
        el.focus({ preventScroll: true });
      },
    });
  };

  /** Turn wheel smoothing on (landing page). No-op for touch or reduced motion. */
  enableSmooth(options: Partial<SmoothOptions> = {}) {
    this.opts = { ...DEFAULTS, ...options };
    if (this.smooth) return true;
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!fine || reduced) return false;
    this.smooth = true;
    window.addEventListener("wheel", this.onWheel, { passive: false });
    document.addEventListener("click", this.onClick, true);
    document.documentElement.classList.add("is-smooth");
    return true;
  }

  disableSmooth() {
    if (!this.smooth) return;
    this.smooth = false;
    window.removeEventListener("wheel", this.onWheel);
    document.removeEventListener("click", this.onClick, true);
    document.documentElement.classList.remove("is-smooth");
    if (this.animating) this.stopAnimation(window.scrollY);
  }

  private stopAnimation(y: number) {
    this.animating = false;
    this.tween = null;
    this.current = this.target = y;
  }

  /* --------------------------------------------------------------- api */

  /** Freeze wheel scrolling (modals). Calls nest. */
  lock() {
    this.locks++;
    if (this.animating) this.stopAnimation(window.scrollY);
    return () => {
      this.locks = Math.max(0, this.locks - 1);
    };
  }

  scrollTo(target: number | Element | string, { offset = 0, duration, immediate = false, onComplete }: ScrollToOptions = {}) {
    let y: number;
    if (typeof target === "number") y = target;
    else {
      const el = typeof target === "string" ? document.querySelector(target) : target;
      if (!el) return;
      // Honour scroll-margin-top so anchors land below the floating nav.
      const margin = parseFloat(getComputedStyle(el).scrollMarginTop) || 0;
      y = el.getBoundingClientRect().top + window.scrollY - margin;
    }
    this.updateLimit();
    y = clamp(y + offset, 0, this.state.limit);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (immediate || reduced) {
      this.stopAnimation(y);
      window.scrollTo(0, y);
      onComplete?.();
      return;
    }
    if (!this.smooth) {
      window.scrollTo({ top: y, behavior: "smooth" });
      if (onComplete) setTimeout(onComplete, 700);
      return;
    }
    const from = window.scrollY;
    const dist = Math.abs(y - from);
    this.current = from;
    this.target = y;
    this.tween = { from, to: y, start: performance.now(), dur: duration ?? clamp(0.55 + dist / 3800, 0.55, 1.5), done: onComplete };
    this.animating = true;
    this.kick();
  }

  destroy() {
    this.disableSmooth();
    this.unsubFrame?.();
    for (const t of this.teardown) t();
    this.listeners.clear();
  }
}

let engine: ScrollEngine | null = null;

/** The page's scroll engine, created on first use in the browser. */
export function getScroll() {
  if (!engine) engine = new ScrollEngine();
  return engine;
}

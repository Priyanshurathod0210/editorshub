/**
 * Pointer and light.
 *
 * `getPointer()` coalesces pointer events into one update per frame.
 *
 * `getLight()` is the page's single light source. On a mouse it trails the
 * cursor on a soft spring; on touch it rests up and to the left (and leans
 * with the phone where the browser reports orientation without a prompt).
 * Everything that has depth (DepthIcon) or a glass rim (Glass) is shaded from
 * this one light, so the whole page agrees on where the light is coming from.
 */
import { ticker } from "./ticker";
import { getScroll } from "./scroll";
import { Spring, clamp } from "./math";

export type PointerState = { x: number; y: number; vx: number; vy: number; fine: boolean; inside: boolean };

type PointerListener = (p: PointerState) => void;

class Pointer {
  readonly state: PointerState = { x: -1, y: -1, vx: 0, vy: 0, fine: false, inside: false };
  private listeners = new Set<PointerListener>();
  private pending = false;
  private lastT = 0;

  constructor() {
    if (typeof window === "undefined") return;
    this.state.fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    window.addEventListener("pointermove", this.onMove, { passive: true });
    window.addEventListener("pointerdown", this.onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", () => {
      this.state.inside = false;
      this.flush();
    });
  }

  private onMove = (e: PointerEvent) => {
    const s = this.state;
    const t = e.timeStamp;
    const dt = this.lastT ? Math.max(1, t - this.lastT) / 1000 : 1 / 60;
    this.lastT = t;
    if (s.inside && e.pointerType === "mouse") {
      // Light low-pass on raw velocity; consumers smooth further if needed.
      s.vx = s.vx * 0.6 + ((e.clientX - s.x) / dt) * 0.4;
      s.vy = s.vy * 0.6 + ((e.clientY - s.y) / dt) * 0.4;
    }
    s.x = e.clientX;
    s.y = e.clientY;
    s.fine = e.pointerType === "mouse" || e.pointerType === "pen";
    s.inside = true;
    this.flush();
  };

  private flush() {
    if (this.pending) return;
    this.pending = true;
    ticker.once(() => {
      this.pending = false;
      for (const fn of this.listeners) fn(this.state);
    }, "read");
  }

  on(fn: PointerListener) {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }
}

let pointer: Pointer | null = null;
export function getPointer() {
  if (!pointer) pointer = new Pointer();
  return pointer;
}

/* ------------------------------------------------------------------ light */

export type LightTarget = {
  el: Element;
  /** Called in the write phase with the element's rect (read phase) and the light position. */
  shade: (rect: DOMRect, lx: number, ly: number) => void;
};

class Light {
  x = new Spring(0, { stiffness: 60, ratio: 1, precision: 0.2 });
  y = new Spring(0, { stiffness: 60, ratio: 1, precision: 0.2 });
  private targets = new Set<LightTarget>();
  private visible = new Set<LightTarget>();
  private byEl = new Map<Element, LightTarget>();
  private io: IntersectionObserver | null = null;
  private running: (() => void) | null = null;
  private dirty = true;
  private reduced = false;
  private rects = new Map<LightTarget, DOMRect>();

  constructor() {
    if (typeof window === "undefined") return;
    this.reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.rest(true);
    this.io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const t = this.byEl.get(e.target);
          if (!t) continue;
          if (e.isIntersecting) this.visible.add(t);
          else this.visible.delete(t);
        }
        this.invalidate();
      },
      { rootMargin: "80px" },
    );
    getPointer().on((p) => {
      if (this.reduced) return;
      if (p.inside && p.fine) {
        this.x.set(p.x);
        this.y.set(p.y);
      } else this.rest(false);
      this.start();
    });
    getScroll().on(() => this.invalidate());
    window.addEventListener("resize", () => {
      if (!getPointer().state.inside) this.rest(false);
      this.invalidate();
    });
    // Phones: lean the light with the device where orientation is available
    // without a permission prompt (Android). iOS stays at rest.
    if (!this.reduced && window.matchMedia("(pointer: coarse)").matches) {
      let last = 0;
      window.addEventListener(
        "deviceorientation",
        (e) => {
          if (e.beta == null || e.gamma == null || e.timeStamp - last < 50) return;
          last = e.timeStamp;
          const w = window.innerWidth, h = window.innerHeight;
          this.x.set(w * (0.5 + clamp(e.gamma / 45, -1, 1) * 0.6));
          this.y.set(h * (0.2 + clamp((e.beta - 45) / 45, -1, 1) * 0.5));
          this.start();
        },
        { passive: true },
      );
    }
  }

  /** Resting light: high and to the left, like a key light. */
  private rest(jump: boolean) {
    const w = window.innerWidth, h = window.innerHeight;
    const rx = w * 0.32, ry = -h * 0.15;
    if (jump) {
      this.x.jump(rx);
      this.y.jump(ry);
    } else {
      this.x.set(rx);
      this.y.set(ry);
    }
  }

  private invalidate() {
    this.dirty = true;
    this.start();
  }

  private start() {
    if (this.running || this.targets.size === 0) return;
    const read = () => {
      for (const t of this.visible) this.rects.set(t, t.el.getBoundingClientRect());
    };
    const write = (_t: number, dt: number) => {
      const mx = this.x.step(dt);
      const my = this.y.step(dt);
      if (!mx && !my && !this.dirty) {
        stopRead();
        stopWrite();
        this.running = null;
        return;
      }
      this.dirty = false;
      const lx = this.x.value, ly = this.y.value;
      for (const t of this.visible) {
        const r = this.rects.get(t);
        if (r) t.shade(r, lx, ly);
      }
    };
    const stopRead = ticker.add(read, "read");
    const stopWrite = ticker.add(write, "write");
    this.running = () => {
      stopRead();
      stopWrite();
    };
  }

  add(t: LightTarget) {
    this.targets.add(t);
    this.byEl.set(t.el, t);
    this.io?.observe(t.el);
    this.invalidate();
    return () => {
      this.targets.delete(t);
      this.visible.delete(t);
      this.byEl.delete(t.el);
      this.rects.delete(t);
      this.io?.unobserve(t.el);
      if (this.targets.size === 0 && this.running) {
        this.running();
        this.running = null;
      }
    };
  }
}

let light: Light | null = null;
export function getLight() {
  if (!light) light = new Light();
  return light;
}

/**
 * Pure shading model for a depth icon, shared by the component and the tests.
 * Returns tilt (deg), highlight position (%), shadow offset (px) and light
 * intensity (0..1) for an icon centred at (cx, cy) under a light at (lx, ly).
 */
export function shadeIcon(cx: number, cy: number, lx: number, ly: number, depth: number, radius = 360, maxTilt = 22) {
  const dx = lx - cx, dy = ly - cy;
  const dist = Math.hypot(dx, dy);
  const nx = dist > 0.001 ? dx / dist : 0, ny = dist > 0.001 ? dy / dist : 0;
  const k = dist / radius;
  // Tilt peaks at `radius` and relaxes both under the light and far from it:
  // an icon right under the cursor faces it head-on.
  const tilt = maxTilt * ((2 * k) / (1 + k * k));
  const lean = Math.min(1, k);
  const intensity = 1 / (1 + k * k * 0.6);
  return {
    rx: -ny * tilt,
    ry: nx * tilt,
    hx: 50 + nx * 38 * lean,
    hy: 50 + ny * 38 * lean,
    sx: -nx * depth * 0.9 * lean,
    sy: -ny * depth * 0.9 * lean + depth * 0.35,
    li: intensity,
  };
}

/** Pure shading for glass rims: angle (deg, 0 = up, clockwise) and highlight position (%). */
export function shadeGlass(rect: { left: number; top: number; width: number; height: number }, lx: number, ly: number) {
  const cx = rect.left + rect.width / 2, cy = rect.top + rect.height / 2;
  const angle = (Math.atan2(lx - cx, -(ly - cy)) * 180) / Math.PI;
  const px = clamp((lx - rect.left) / Math.max(1, rect.width), -0.5, 1.5) * 100;
  const py = clamp((ly - rect.top) / Math.max(1, rect.height), -0.5, 1.5) * 100;
  const dist = Math.hypot(lx - cx, ly - cy);
  const reach = Math.max(rect.width, rect.height);
  return { angle: (angle + 360) % 360, px, py, li: 1 / (1 + Math.pow(dist / (reach * 1.4 + 200), 2)) };
}

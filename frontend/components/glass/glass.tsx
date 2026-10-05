"use client";

/**
 * Liquid glass surfaces.
 *
 * `useGlass(ref)` turns any element with the `.glass` class into liquid
 * glass: in Chromium the backdrop is refracted through a displacement map cut
 * to the element's exact size and corner radius (lib/glass); everywhere the
 * rim and specular highlight are shaded live from the page light (the
 * cursor), so the material catches light as you move. Without Chromium, or
 * with prefers-reduced-transparency, the CSS frosted fallback stays.
 */
import { useEffect, useRef, type ComponentPropsWithoutRef, type ElementType, type ReactNode, type RefObject } from "react";
import { glassFilter, supportsBackdropRefraction } from "@/lib/glass/filters";
import { outerReach } from "@/lib/glass/overflow";
import { getLight, shadeGlass } from "@/lib/motion/pointer";

export type GlassOptions = {
  /** Corner radius in px, or "pill" for height / 2. Defaults to the computed border-radius. */
  radius?: number | "pill";
  /** Width of the refracting rim, px. Defaults to a share of the short side. */
  bezel?: number;
  /** Peak displacement in px. */
  strength?: number;
  dispersion?: number;
  blur?: number;
  saturate?: number;
  /** Shade the rim from the page light. */
  lit?: boolean;
  /** Skip refraction (e.g. very large surfaces) but keep the lit rim. */
  refract?: boolean;
};

function set(el: HTMLElement, k: string, v: string) {
  if (el.style.getPropertyValue(k) !== v) el.style.setProperty(k, v);
}

export function useGlass(ref: RefObject<HTMLElement | null>, opts: GlassOptions = {}) {
  const { radius, bezel, strength, dispersion, blur, saturate, lit = true, refract = true } = opts;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const cleanups: (() => void)[] = [];

    if (lit) {
      cleanups.push(
        getLight().add({
          el,
          shade(rect, lx, ly) {
            const s = shadeGlass(rect, lx, ly);
            set(el, "--la", `${s.angle.toFixed(1)}deg`);
            set(el, "--lx", `${s.px.toFixed(1)}%`);
            set(el, "--ly", `${s.py.toFixed(1)}%`);
            set(el, "--li", s.li.toFixed(3));
          },
        }),
      );
    }

    if (refract && supportsBackdropRefraction()) {
      let timer = 0;
      let lastKey = "";
      const apply = () => {
        const w = el.offsetWidth, h = el.offsetHeight;
        if (w < 4 || h < 4) return;
        const cs = getComputedStyle(el);
        const r = radius === "pill" ? h / 2 : radius ?? (parseFloat(cs.borderTopLeftRadius) || 0);
        const short = Math.min(w, h);
        const b = bezel ?? Math.max(6, Math.min(28, short * 0.32));
        const s = strength ?? Math.max(8, Math.min(42, short * 0.42));
        const key = `${w}x${h}:${r}:${b}:${s}`;
        if (key === lastKey) return;
        lastKey = key;
        const id = glassFilter({ width: w, height: h, radius: r, bezel: b, strength: s, dispersion, blur, saturate });
        el.dataset.glassFilter = id;
        el.style.backdropFilter = `url(#${id})`;
        el.classList.add("is-liquid");
        if (process.env.NODE_ENV !== "production") checkInk(el);
      };
      apply();
      const ro = new ResizeObserver(() => {
        clearTimeout(timer);
        timer = window.setTimeout(apply, 90);
      });
      ro.observe(el);
      cleanups.push(() => {
        ro.disconnect();
        clearTimeout(timer);
        el.style.backdropFilter = "";
        el.classList.remove("is-liquid");
        delete el.dataset.glassFilter;
      });
    }
    return () => cleanups.forEach((c) => c());
  }, [ref, radius, bezel, strength, dispersion, blur, saturate, lit, refract]);
}

const warned = new WeakSet<HTMLElement>();

/**
 * Development guard: refracting glass must paint nothing past its left or top
 * edge, or Chromium shifts the refraction (lib/glass/overflow). Catches an
 * outer shadow, an outline or unclipped content added by a later stylesheet.
 */
function checkInk(el: HTMLElement) {
  if (warned.has(el)) return;
  const cs = getComputedStyle(el);
  const reach = outerReach(cs);
  const clipped = /clip|hidden/.test(cs.overflowX) && /clip|hidden/.test(cs.overflowY);
  if (reach.left === 0 && reach.top === 0 && clipped) return;
  warned.add(el);
  console.warn(
    `[glass] .${[...el.classList].join(".")} paints outside its box (${reach.left}px left, ${reach.top}px top${clipped ? "" : ", content not clipped"}). ` +
      "Chromium shifts backdrop refraction by that much: cast the shadow from a sibling and keep overflow clipped.",
    el,
  );
}

type GlassProps<T extends ElementType> = GlassOptions & {
  as?: T;
  className?: string;
  children?: ReactNode;
} & Omit<ComponentPropsWithoutRef<T>, keyof GlassOptions | "as" | "className" | "children">;

/** A liquid glass element. `as` picks the tag; everything else passes through. */
export function Glass<T extends ElementType = "div">({ as, className = "", children, radius, bezel, strength, dispersion, blur, saturate, lit, refract, ...rest }: GlassProps<T>) {
  const ref = useRef<HTMLElement>(null);
  useGlass(ref, { radius, bezel, strength, dispersion, blur, saturate, lit, refract });
  const Tag = (as ?? "div") as ElementType;
  return (
    <Tag ref={ref} className={`glass ${className}`} {...rest}>
      {children}
    </Tag>
  );
}

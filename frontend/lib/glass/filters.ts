/**
 * SVG filter registry for liquid glass (browser only).
 *
 * Each distinct glass size gets one <filter> in a hidden <svg> at the end of
 * <body>: blur → displacement (three passes for chromatic dispersion) →
 * saturation. Filters are cached by geometry and evicted least-recently-used,
 * so resizing a window doesn't leak hundreds of them.
 *
 * Real refraction of the backdrop needs `backdrop-filter: url(#…)`, which only
 * Chromium renders today. Safari and Firefox get the frosted fallback in CSS;
 * element-level lenses (filter: url(#…) on content we own, as in the landing
 * hero) work in every engine.
 */
import { displacementMap, refractionProfile } from "./displacement";

export type GlassFilterSpec = {
  width: number;
  height: number;
  radius: number;
  bezel: number;
  /** Peak displacement in px. */
  strength: number;
  /** 0..1: spread between the red and blue displacement (colour fringing at the rim). */
  dispersion?: number;
  /** Gaussian blur of the backdrop before refraction, px. */
  blur?: number;
  saturate?: number;
};

const NS = "http://www.w3.org/2000/svg";
const MAX = 48;
const cache = new Map<string, string>();
let defs: SVGDefsElement | null = null;
let seq = 0;
let profile: Float32Array | null = null;
let supported: boolean | null = null;

/** Chromium is the only engine that applies SVG filters to backdrop-filter. */
export function supportsBackdropRefraction() {
  if (supported !== null) return supported;
  if (typeof window === "undefined") return false;
  const brands = (navigator as Navigator & { userAgentData?: { brands: { brand: string }[] } }).userAgentData?.brands;
  const chromium = brands ? brands.some((b) => /Chromium|Google Chrome|Microsoft Edge|Opera/.test(b.brand)) : /\bChrome\/\d+/.test(navigator.userAgent) && !/\bCriOS\b|\bEdgiOS\b/.test(navigator.userAgent);
  const reduced = window.matchMedia("(prefers-reduced-transparency: reduce)").matches;
  supported = chromium && !reduced && CSS.supports("backdrop-filter", "url(#x)");
  return supported;
}

function root() {
  if (defs && defs.isConnected) return defs;
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("width", "0");
  svg.setAttribute("height", "0");
  svg.style.cssText = "position:absolute;width:0;height:0;overflow:hidden;pointer-events:none";
  defs = document.createElementNS(NS, "defs");
  svg.appendChild(defs);
  document.body.appendChild(svg);
  cache.clear();
  return defs;
}

function mapUrl(width: number, height: number, radius: number, bezel: number) {
  profile ??= refractionProfile();
  // Big panels don't need a full-resolution map: the bevel is smooth and the
  // filter interpolates. Keeps generation under a few ms.
  const area = width * height;
  const resolution = area > 360_000 ? 0.35 : area > 120_000 ? 0.5 : 1;
  const m = displacementMap({ width, height, radius, bezel, resolution }, profile);
  const c = document.createElement("canvas");
  c.width = m.width;
  c.height = m.height;
  c.getContext("2d")!.putImageData(new ImageData(m.data, m.width, m.height), 0, 0);
  return c.toDataURL("image/png");
}

function el(name: string, attrs: Record<string, string | number>) {
  const n = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
  return n;
}

/** Returns the id of a filter for this geometry, creating it if needed. */
export function glassFilter(spec: GlassFilterSpec) {
  const width = Math.max(2, Math.round(spec.width));
  const height = Math.max(2, Math.round(spec.height));
  const radius = Math.round(Math.min(spec.radius, width / 2, height / 2));
  const bezel = Math.round(Math.min(spec.bezel, width / 2, height / 2));
  const { strength, dispersion = 0.5, blur = 0.6, saturate = 1.5 } = spec;
  const key = [width, height, radius, bezel, strength, dispersion, blur, saturate].join(":");
  const d = root();
  const hit = cache.get(key);
  if (hit && document.getElementById(hit)) {
    cache.delete(key);
    cache.set(key, hit); // refresh LRU position
    return hit;
  }

  const id = `lg-${++seq}`;
  const f = el("filter", { id, x: 0, y: 0, width, height, filterUnits: "userSpaceOnUse", primitiveUnits: "userSpaceOnUse", "color-interpolation-filters": "sRGB" });
  f.appendChild(el("feGaussianBlur", { in: "SourceGraphic", stdDeviation: blur, result: "soft" }));
  const img = el("feImage", { x: 0, y: 0, width, height, preserveAspectRatio: "none", result: "map" });
  img.setAttribute("href", mapUrl(width, height, radius, bezel));
  f.appendChild(img);
  const scale = strength * 2;
  if (dispersion > 0) {
    // Red bends least, blue most: three passes, recombined with screen.
    const spread = 0.09 * dispersion;
    const channels: [string, number, string][] = [
      ["r", scale * (1 - spread), "1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0"],
      ["g", scale, "0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0"],
      ["b", scale * (1 + spread), "0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0"],
    ];
    for (const [c, s, m] of channels) {
      f.appendChild(el("feDisplacementMap", { in: "soft", in2: "map", scale: s.toFixed(2), xChannelSelector: "R", yChannelSelector: "G", result: `d${c}` }));
      f.appendChild(el("feColorMatrix", { in: `d${c}`, type: "matrix", values: m, result: c }));
    }
    f.appendChild(el("feBlend", { in: "r", in2: "g", mode: "screen", result: "rg" }));
    f.appendChild(el("feBlend", { in: "rg", in2: "b", mode: "screen", result: "lens" }));
  } else {
    f.appendChild(el("feDisplacementMap", { in: "soft", in2: "map", scale: scale.toFixed(2), xChannelSelector: "R", yChannelSelector: "G", result: "lens" }));
  }
  f.appendChild(el("feColorMatrix", { in: "lens", type: "saturate", values: saturate }));
  d.appendChild(f);
  cache.set(key, id);

  while (cache.size > MAX) {
    const [oldKey, oldId] = cache.entries().next().value as [string, string];
    cache.delete(oldKey);
    // Only drop filters no element still points at.
    if (!document.querySelector(`[data-glass-filter="${oldId}"]`)) document.getElementById(oldId)?.remove();
  }
  return id;
}

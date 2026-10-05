/**
 * Liquid glass optics, as pure maths (unit-tested; no DOM).
 *
 * A glass element is modelled as a slab whose edge is a convex bevel: flat in
 * the middle, curving down to the rim across `bezel` pixels. Light passing
 * through the bevel refracts (Snell's law), so what you see near the rim of
 * the glass is pulled in from further inside: the lensing that makes Apple's
 * Liquid Glass read as a physical material rather than a blur.
 *
 * We precompute that lateral displacement as a 1D profile across the bevel,
 * then sweep it around a rounded rectangle along the surface normal and encode
 * it into an RGBA displacement map for SVG feDisplacementMap:
 *
 *   R = 128 + dx * 127,  G = 128 + dy * 127   (dx, dy in -1..1)
 *
 * The filter then shifts each backdrop pixel by `scale * (C - 0.5)`.
 */
import { clamp } from "@/lib/motion/math";

/**
 * Height of the bevel at normalised distance x from the rim (0 = rim,
 * 1 = where the flat top begins). A squircle, (1 - (1 - x)^4)^(1/4): rises
 * steeply from the rim and eases into the flat top with no visible crease.
 */
export const bevelHeight = (x: number) => Math.pow(1 - Math.pow(1 - clamp(x), 4), 0.25);

/**
 * Lateral displacement across the bevel, normalised so the peak is 1.
 * A vertical ray hits the bevel where its surface normal is tilted by θ;
 * it refracts to θt = asin(sin θ / n) and travels through the remaining glass
 * height h, landing h·tan(θ − θt) to the side.
 */
export function refractionProfile(samples = 96, ior = 1.5) {
  const out = new Float32Array(samples);
  const e = 1 / (samples * 4);
  let peak = 0;
  for (let i = 0; i < samples; i++) {
    const x = i / (samples - 1);
    const h = bevelHeight(x);
    const x0 = Math.max(0, x - e), x1 = Math.min(1, x + e);
    const slope = (bevelHeight(x1) - bevelHeight(x0)) / (x1 - x0);
    const theta = Math.atan(slope);
    const thetaT = Math.asin(Math.sin(theta) / ior);
    const d = h * Math.tan(theta - thetaT);
    out[i] = d;
    if (d > peak) peak = d;
  }
  if (peak > 0) for (let i = 0; i < samples; i++) out[i] /= peak;
  return out;
}

function sample(profile: Float32Array, t: number) {
  const f = clamp(t) * (profile.length - 1);
  const i = Math.floor(f);
  const j = Math.min(profile.length - 1, i + 1);
  return profile[i] + (profile[j] - profile[i]) * (f - i);
}

/**
 * Signed distance from (px, py) to a w×h rounded rectangle with corner radius
 * r (negative inside), plus the outward unit normal of the nearest edge.
 */
export function roundRectSdf(px: number, py: number, w: number, h: number, r: number) {
  const hw = w / 2, hh = h / 2;
  r = Math.min(r, hw, hh);
  const sx = px < hw ? -1 : 1, sy = py < hh ? -1 : 1;
  const qx = Math.abs(px - hw) - (hw - r);
  const qy = Math.abs(py - hh) - (hh - r);
  let nx: number, ny: number, d: number;
  if (qx > 0 && qy > 0) {
    const len = Math.hypot(qx, qy);
    nx = (qx / len) * sx;
    ny = (qy / len) * sy;
    d = len - r;
  } else if (qx > qy) {
    nx = sx;
    ny = 0;
    d = qx - r;
  } else {
    nx = 0;
    ny = sy;
    d = qy - r;
  }
  return { d, nx, ny };
}

export type MapSpec = {
  width: number;
  height: number;
  radius: number;
  /** Width of the refracting bevel in px. */
  bezel: number;
  /** Map resolution relative to CSS px (the filter scales it back up). */
  resolution?: number;
};

/** RGBA displacement map for a rounded-rect lens. Pixels outside the shape or on the flat top are neutral. */
export function displacementMap({ width, height, radius, bezel, resolution = 1 }: MapSpec, profile: Float32Array = refractionProfile()) {
  const w = Math.max(1, Math.round(width * resolution));
  const h = Math.max(1, Math.round(height * resolution));
  const r = radius * resolution, b = Math.max(1, bezel * resolution);
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const { d, nx, ny } = roundRectSdf(x + 0.5, y + 0.5, w, h, r);
      let dx = 0, dy = 0;
      const inside = -d;
      if (inside > 0 && inside < b) {
        const m = sample(profile, inside / b);
        // Pull from inward: the rim shows what lies further inside the glass.
        dx = -nx * m;
        dy = -ny * m;
      }
      data[i] = 128 + dx * 127;
      data[i + 1] = 128 + dy * 127;
      data[i + 2] = 128;
      data[i + 3] = 255;
    }
  }
  return { data, width: w, height: h };
}

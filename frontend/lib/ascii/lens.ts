/**
 * A camera lens drawn in characters, seen from the front: the knurled focus
 * ring, the engraved name ring, the front glass, and a seven-blade iris
 * behind it. Pure functions only (no DOM), so the geometry is unit-tested
 * (tests/unit/ascii-lens.test.ts); app/(auth)/aperture.tsx draws it.
 *
 * Units: positions in CSS pixels relative to the lens centre, with y down.
 * Brightness in 0..1. The light is a direction in the lens plane, in lens
 * radii (0,0 is head-on), and every part of the lens is lit from it, so the
 * picture agrees with the page light that shades the rest of the platform.
 */

/** Characters from empty to dense, in JetBrains Mono. */
export const RAMP = " .:-=+*#%@";

export const BLADES = 7;

/** Proportions of the lens, as fractions of its outer radius. */
export const LENS = {
  knurl: [0.88, 1] as const, // the focus ring's grip
  text: 0.79, // the engraved name ring
  glass: 0.68, // the front element
};

/** The aperture travels between these fractions of the glass radius. */
export const OPEN = 0.9;
export const SHUT = 0.26;

export type Light = { x: number; y: number };

export type LensFrame = {
  /** Outer radius in px. */
  R: number;
  /** Iris opening as a fraction of the glass radius (SHUT..OPEN). */
  aperture: number;
  /** Iris rotation in radians: the blades turn as they close. */
  iris: number;
  /** Focus ring rotation in radians. */
  ring: number;
  light: Light;
  /** Parallax: the glass and iris sit deeper than the rings, so they slide this far (px) with the light. */
  shift?: { x: number; y: number };
};

/** Ink for each layer, and the character to use where a part has its own (grooves, seams, outlines). */
export type Ink = { bright: number; dim: number; red: number; cb?: string; cd?: string };

const NONE: Ink = { bright: 0, dim: 0, red: 0 };

export const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

/** The character for a brightness, from RAMP. */
export function glyph(b: number) {
  const i = Math.round(clamp01(b) * (RAMP.length - 1));
  return RAMP[i];
}

/**
 * The groove direction at angle `theta` around the ring, as a character:
 * grooves on a focus ring point at the centre, so at the top they are
 * vertical and at the sides horizontal. Screen y points down.
 */
export function radialChar(theta: number) {
  const t = ((theta % Math.PI) + Math.PI) % Math.PI;
  return "-\\|/"[Math.round(t / (Math.PI / 4)) % 4];
}

/** The outline direction at angle `theta` around a circle, as a character. */
export const tangentChar = (theta: number) => radialChar(theta + Math.PI / 2);

/**
 * Signed distance from `p` to a regular polygon with `n` sides and
 * circumradius `r`, in the polygon's own frame: corners at angles 2πk/n (one
 * on +x), the same corners `seamDistance` starts its seams from. Negative
 * inside. Exact along each edge's normal, which is all the iris needs.
 */
export function polygonSdf(px: number, py: number, n: number, r: number) {
  const half = Math.PI / n;
  const a = Math.atan2(py, px);
  // Angle from the nearest edge normal (normals point at (2k+1)π/n).
  const sector = (((a % (2 * half)) + 2 * half) % (2 * half)) - half;
  return Math.hypot(px, py) * Math.cos(sector) - r * Math.cos(half);
}

/**
 * Distance from `p` to the seams between iris blades. Each blade's edge is a
 * side of the opening; past the opening's corner the same line carries on to
 * the rim as the seam between two blades. Returns the distance to the nearest
 * seam, in the same units as `p`.
 */
export function seamDistance(px: number, py: number, n: number, r: number) {
  let best = Infinity;
  for (let k = 0; k < n; k++) {
    const a0 = (2 * Math.PI * k) / n;
    const a1 = (2 * Math.PI * (k + 1)) / n;
    const x0 = r * Math.cos(a0), y0 = r * Math.sin(a0);
    const x1 = r * Math.cos(a1), y1 = r * Math.sin(a1);
    const ex = x1 - x0, ey = y1 - y0;
    const len = Math.hypot(ex, ey);
    // Parameter along the edge from its first corner; the seam is t > 1.
    const t = ((px - x0) * ex + (py - y0) * ey) / (len * len);
    if (t <= 1) continue;
    const d = Math.abs((px - x0) * ey - (py - y0) * ex) / len;
    if (d < best) best = d;
  }
  return best;
}

/** Standard full stops, widest first. */
export const STOPS = [1.4, 2, 2.8, 4, 5.6, 8, 11, 16];

/**
 * The f-number for an iris opening: wide open is f/1.4 and the smallest
 * opening f/16, with the stops spaced as a photographer expects (each stop
 * halves the light, so the area falls by half and the diameter by √2).
 */
export function fNumber(aperture: number) {
  const k = clamp01((OPEN - aperture) / (OPEN - SHUT));
  const stops = Math.log2(16 / 1.4) * 2; // ~7 stops between 1.4 and 16
  return 1.4 * Math.pow(2, (k * stops) / 2);
}

/** The nearest full stop to an f-number, measured in stops, as a label. */
export function stopLabel(f: number) {
  let best = STOPS[0];
  for (const s of STOPS) if (Math.abs(Math.log2(s / f)) < Math.abs(Math.log2(best / f))) best = s;
  return `f/${best}`;
}

/**
 * One cell of the lens. `dx`, `dy` are the cell centre relative to the lens
 * centre in px; `cell` is the cell height in px (edges are drawn about one
 * cell thick). Returns how much ink each layer gets, and a fixed character
 * where the part has one (grooves, seams).
 */
export function shadeLens(dx: number, dy: number, f: LensFrame, cell: number): Ink {
  const { R, light } = f;
  const r = Math.hypot(dx, dy);
  if (r > R) return NONE;
  const theta = Math.atan2(dy, dx);
  const lightAngle = Math.atan2(light.y, light.x);
  const lightLen = Math.min(1.6, Math.hypot(light.x, light.y));
  // How much this side of the lens faces the light (1 facing, 0 away).
  const facing = 0.5 + 0.5 * Math.cos(theta - lightAngle) * Math.min(1, lightLen + 0.35);
  const nr = r / R;

  // Focus ring: grooves pointing at the centre, brighter on the lit side.
  if (nr >= LENS.knurl[0]) {
    const groove = Math.sin(theta * 64 + f.ring);
    if (groove < 0.15) return { bright: 0, dim: 0.22 * facing, red: 0 };
    const v = 0.25 + 0.75 * facing;
    return v > 0.62 ? { bright: v, dim: 0, red: 0, cb: radialChar(theta) } : { bright: 0, dim: v + 0.2, red: 0, cd: radialChar(theta) };
  }

  // The engraving sits on the top and bottom of this band (the caller lays it
  // out as text); the band stays dark so the type reads.
  if (nr >= LENS.glass + 0.05) return NONE;

  // Front glass, in glass radii, shifted for depth.
  const G = R * LENS.glass;
  const gx = (dx - (f.shift?.x ?? 0)) / G, gy = (dy - (f.shift?.y ?? 0)) / G;
  const gr = Math.hypot(gx, gy);
  const px = cell / G;
  if (gr > 1 + px * 1.5) return NONE;

  // The glass's own edge: a thin lit rim, drawn as an outline.
  const rim = Math.exp(-(((gr - 1) / (px * 0.6)) ** 2)) * (0.25 + 0.65 * facing);
  if (gr > 1) return rim < 0.08 ? NONE : rim > 0.45 ? { bright: rim, dim: 0, red: 0, cb: tangentChar(theta) } : { bright: 0, dim: rim + 0.25, red: 0, cd: tangentChar(theta) };

  // The iris behind the glass, turned by `iris`. Blades are dark metal with
  // lit edges; the opening is the dark of the camera.
  const c = Math.cos(-f.iris), s = Math.sin(-f.iris);
  const ix = gx * c - gy * s, iy = gx * s + gy * c;
  const sdf = polygonSdf(ix, iy, BLADES, f.aperture);
  let dim = 0;
  let cd: string | undefined;
  // The opening's lip catches the light, so the hole reads at any size.
  const lip = Math.exp(-((sdf / (px * 0.55)) ** 2)) * (0.4 + 0.5 * facing);
  if (sdf > 0) {
    const seam = seamDistance(ix, iy, BLADES, f.aperture);
    const edge = Math.exp(-((sdf / (px * 0.7)) ** 2));
    // Metal, a little brighter toward the light, and the seams between blades.
    dim = 0.14 + 0.12 * facing + 0.5 * edge;
    if (seam < px * 0.55) {
      dim = Math.max(dim, 0.42 + 0.2 * facing);
      cd = "·";
    }
  }

  // Reflections on the front glass, on top of the iris: a broad highlight
  // toward the light, a small one across from it, and two coating rings that
  // catch the light on the near side (and not at all when it is head-on).
  const hx = (light.x / Math.max(1, lightLen)) * 0.48, hy = (light.y / Math.max(1, lightLen)) * 0.48;
  const spec = Math.exp(-(((gx - hx) ** 2 + (gy - hy) ** 2) / (2 * 0.1 ** 2)));
  const spec2 = 0.55 * Math.exp(-(((gx + hx * 0.55) ** 2 + (gy + hy * 0.55) ** 2) / (2 * 0.045 ** 2)));
  const side = Math.min(1, lightLen);
  const arcs = (rr: number) => Math.exp(-(((gr - rr) / (px * 0.75)) ** 2)) * Math.max(0, Math.cos(theta - lightAngle)) ** 2 * side;
  const coat = 0.55 * Math.max(arcs(0.9), arcs(0.56));
  const glow = Math.max(spec, spec2, lip);
  const line = Math.max(coat, rim);
  const bright = Math.max(glow, line);
  const cb = line > glow && line >= 0.16 ? tangentChar(theta) : undefined;

  // One red glint: the record light reflected in the glass, opposite the
  // main highlight and a little off the axis.
  const gl = { x: -hy * 0.72 - hx * 0.25, y: hx * 0.72 - hy * 0.25 };
  const red = Math.hypot(gx - gl.x, gy - gl.y) < px * 0.5 ? 1 : 0;

  if (bright < 0.08 && dim === 0 && !red) return NONE;
  return { bright, dim, red, cb, cd };
}

/** A cheap, stable hash of a cell to 0..1, for the dust around the lens. */
export function hash2(a: number, b: number) {
  let h = (a * 374761393 + b * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

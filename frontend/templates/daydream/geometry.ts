/**
 * Plane geometry for the laptop scroll-in: the work section is a full-screen
 * page drawn onto the laptop's screen, so we need the projective transform
 * that takes a w × h rectangle to any four corners.
 */

export type Pt = [x: number, y: number];
/** Corners in order: top left, top right, bottom right, bottom left. */
export type Quad = [Pt, Pt, Pt, Pt];

/**
 * The 3 × 3 projective matrix taking the unit square to `q` (Heckbert's
 * square-to-quad), returned row-major as [a, b, c, d, e, f, g, h, 1] with
 * x' = (a·u + b·v + c) / (g·u + h·v + 1) and the same for y' with d, e, f.
 */
function squareTo(q: Quad) {
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = q;
  const sx = x0 - x1 + x2 - x3;
  const sy = y0 - y1 + y2 - y3;
  if (Math.abs(sx) < 1e-9 && Math.abs(sy) < 1e-9) {
    // A parallelogram: affine is enough.
    return [x1 - x0, x3 - x0, x0, y1 - y0, y3 - y0, y0, 0, 0, 1];
  }
  const dx1 = x1 - x2, dx2 = x3 - x2, dy1 = y1 - y2, dy2 = y3 - y2;
  const den = dx1 * dy2 - dx2 * dy1;
  const g = (sx * dy2 - dx2 * sy) / den;
  const h = (dx1 * sy - sx * dy1) / den;
  return [x1 - x0 + g * x1, x3 - x0 + h * x3, x0, y1 - y0 + g * y1, y3 - y0 + h * y3, y0, g, h, 1];
}

/**
 * A CSS matrix3d() that draws an element of size w × h (transform-origin at
 * its top left) onto the quad `q`, in the same pixel space.
 */
export function quadTransform(w: number, h: number, q: Quad): string {
  const [a, b, c, d, e, f, g, hh] = squareTo(q);
  // Scale the element's pixels down to the unit square first.
  const A = a / w, B = b / h, D = d / w, E = e / h, G = g / w, H = hh / h;
  // Column-major 4 × 4, with z passed through untouched.
  const m = [A, D, 0, G, B, E, 0, H, 0, 0, 1, 0, c, f, 0, 1];
  return `matrix3d(${m.map((v) => +v.toFixed(9)).join(",")})`;
}

/** Where the transform from quadTransform sends the point (x, y): for tests and hit checks. */
export function project(w: number, h: number, q: Quad, x: number, y: number): Pt {
  const [a, b, c, d, e, f, g, hh] = squareTo(q);
  const u = x / w, v = y / h;
  const z = g * u + hh * v + 1;
  return [(a * u + b * v + c) / z, (d * u + e * v + f) / z];
}

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const lerpQuad = (a: Quad, b: Quad, t: number): Quad => a.map((p, i) => [lerp(p[0], b[i][0], t), lerp(p[1], b[i][1], t)]) as Quad;

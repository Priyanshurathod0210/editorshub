import { textEm } from "./metrics";

/**
 * The name: how it fits its column, and the numbers behind its one-time
 * resolve. Pure functions, so the server can size the name exactly in CSS
 * and the maths is unit tested.
 */

/** Resting tracking of the big type, in em per character. */
export const TRACK: Record<string, number> = { archivo: -0.03, bodoni: -0.03 };

/** Largest the name gets (px); one line may use 44% of the screen height, two lines 21% each. */
export const NAME_MAX = 190;

/** Font axes the resolve travels, from its first frame to rest (font axis units). */
export const PATHS: Record<string, { from: Record<string, number>; to: Record<string, number> }> = {
  archivo: { from: { wdth: 62, wght: 200 }, to: { wdth: 86, wght: 470 } },
  bodoni: { from: { opsz: 6, wght: 900 }, to: { opsz: 96, wght: 450 } },
};

/** Axis values at path position e (0 = first frame, 1 = rest); font-weight is "wght". */
export function axesAt(face: string, e: number) {
  const p = PATHS[face] ?? PATHS.archivo;
  return Object.fromEntries(Object.keys(p.to).map((k) => [k, p.from[k] + (p.to[k] - p.from[k]) * e])) as Record<string, number>;
}

/** Splits words into k contiguous lines, minimising the widest line. Names are short, so exhaustive search is fine. */
export function partition(widths: number[], space: number, k: number): { breaks: number[]; widest: number } {
  const n = widths.length;
  const lineW = (a: number, b: number) => widths.slice(a, b).reduce((s, w) => s + w, 0) + space * (b - a - 1);
  let best = { breaks: [n], widest: lineW(0, n) };
  const rec = (start: number, left: number, acc: number[], widest: number) => {
    if (widest >= best.widest) return;
    if (left === 1) {
      const w = Math.max(widest, lineW(start, n));
      if (w < best.widest) best = { breaks: [...acc, n], widest: w };
      return;
    }
    for (let end = start + 1; end <= n - left + 1; end++) rec(end, left - 1, [...acc, end], Math.max(widest, lineW(start, end)));
  };
  if (k > 1 && n > 1) {
    best = { breaks: [n], widest: Infinity };
    rec(0, Math.min(k, n), [], 0);
  }
  return best;
}

export type NameFit = {
  /** Width of the whole name on one line, in em (tracking included). */
  one: number;
  /** The two lines when breaking is worth it, with the wider one's width in em. */
  two: { lines: [string, string]; em: number } | null;
  /** Below this column width (px), two lines make the name at least 1.35 times bigger, so it breaks. */
  breakBelow: number | null;
};

/**
 * One line unless two lines make the name a good deal bigger. Two lines are
 * only better while one line is held below NAME_MAX by the column's width,
 * so the break is a single width threshold the CSS can apply with a
 * container query: below it, two lines; above it, one.
 */
export function fitName(name: string, face: string): NameFit {
  const t = TRACK[face] ?? 0;
  const words = name.trim().split(/\s+/).filter(Boolean);
  const one = textEm(words.join(" "), face, t);
  if (words.length < 2) return { one, two: null, breakBelow: null };
  const widths = words.map((w) => textEm(w, face, t));
  const space = textEm(" ", face, t);
  const p = partition(widths, space, 2);
  if (p.breaks.length < 2 || one / p.widest < 1.35) return { one, two: null, breakBelow: null };
  const cut = p.breaks[0];
  return { one, two: { lines: [words.slice(0, cut).join(" "), words.slice(cut).join(" ")], em: p.widest }, breakBelow: Math.round((NAME_MAX * one) / 1.35) };
}

/** Natural width at path position e, interpolated from widths measured along the path. */
export function widthAt(samples: { e: number; w: number }[], e: number) {
  if (e <= samples[0].e) return samples[0].w;
  for (let i = 1; i < samples.length; i++) {
    const a = samples[i - 1], b = samples[i];
    if (e <= b.e) return a.w + ((b.w - a.w) * (e - a.e)) / (b.e - a.e);
  }
  return samples[samples.length - 1].w;
}

/**
 * Letter spacing (px per character) that holds a line at `target` px while
 * its letters change shape: the keyframe holds, only the inside moves.
 */
export const holdTracking = (target: number, natural: number, chars: number) => (target - natural) / Math.max(1, chars);

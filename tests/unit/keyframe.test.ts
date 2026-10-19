import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Editor, PortfolioProject } from "@backend/db/types";
import { DEFAULT_PRESET, DURATIONS, FPS, PRESETS, bezier, cssCurve, cssEase, frames, quantize, timing, type Curve } from "@/templates/keyframe/ease";
import { COLUMNS, compose, place, shapeOf, type Mode, type Piece, type Row, type Shape } from "@/templates/keyframe/layout";
import { NAME_MAX, PATHS, TRACK, axesAt, fitName, holdTracking, partition, widthAt } from "@/templates/keyframe/ident";
import { textEm } from "@/templates/keyframe/metrics";
import { caption, categories, clientsOf, reelPlan, workItems } from "@/templates/keyframe/data";
import { resolveTheme } from "@/templates/registry";
import { embedFor, ratioOf } from "@/templates/shared";
import type { SiteData } from "@/templates/types";

/* ---------- ease.ts ---------- */

const preset = (key: string) => PRESETS.find((p) => p.key === key)!;

/** The curve at its own parameter s, independent of the solver, to check f(x(s)) = y(s). */
function pointAt([x1, y1, x2, y2]: Curve, s: number) {
  const b = (p1: number, p2: number) => 3 * p1 * s * (1 - s) ** 2 + 3 * p2 * s * s * (1 - s) + s ** 3;
  return { x: b(x1, x2), y: b(y1, y2) };
}

describe("ease: the curve", () => {
  it("linear is the identity and clamps outside 0..1", () => {
    const f = bezier([0, 0, 1, 1]);
    for (const t of [0, 0.1, 0.25, 0.5, 0.8, 1]) expect(f(t)).toBeCloseTo(t, 6);
    expect(f(-0.5)).toBe(0);
    expect(f(1.5)).toBe(1);
  });

  it("matches CSS ease-in-out at known points and pins the ends", () => {
    const f = bezier([0.42, 0, 0.58, 1]);
    expect(f(0)).toBe(0);
    expect(f(1)).toBe(1);
    expect(f(0.5)).toBeCloseTo(0.5, 5);
    // A symmetric curve: f(t) + f(1 - t) = 1.
    for (const t of [0.1, 0.3, 0.45]) expect(f(t) + f(1 - t)).toBeCloseTo(1, 5);
  });

  it("solves the steep expo curve monotonically and without drift", () => {
    const curve: Curve = [0.16, 1, 0.3, 1];
    const f = bezier(curve);
    let prev = 0;
    for (let i = 1; i <= 1000; i++) {
      const v = f(i / 1000);
      expect(v).toBeGreaterThanOrEqual(prev - 1e-9);
      expect(v).toBeLessThanOrEqual(1 + 1e-9);
      prev = v;
    }
    for (let i = 1; i < 100; i++) {
      const { x, y } = pointAt(curve, i / 100);
      expect(f(x)).toBeCloseTo(y, 5);
    }
  });

  it("lets Back out overshoot past 1 and still land on 1", () => {
    const f = bezier(preset("back").curve);
    const peak = Math.max(...Array.from({ length: 101 }, (_, i) => f(i / 100)));
    expect(peak).toBeGreaterThan(1.05);
    expect(f(1)).toBe(1);
  });
});

describe("ease: the frame clock", () => {
  it("converts frames at 24 fps to whole milliseconds", () => {
    expect(FPS).toBe(24);
    expect(frames(6)).toBe(250);
    expect(frames(24)).toBe(1000);
    expect(frames(72)).toBe(3000);
    for (let n = 0; n <= 100; n++) expect(frames(n)).toBe(Math.round((n * 1000) / 24));
  });

  it("keeps every duration a whole number of frames", () => {
    for (const n of DURATIONS) {
      expect(Number.isInteger(n)).toBe(true);
      expect(n).toBeGreaterThan(0);
    }
  });

  it("holds a 12 frame move for two frames at a time: six drawings, then 1", () => {
    const steps = new Set<number>();
    for (let i = 0; i <= 240; i++) {
      const q = quantize(i / 240, 12) * 6;
      expect(Math.abs(q - Math.round(q))).toBeLessThan(1e-9);
      steps.add(Math.round(q));
    }
    expect([...steps].sort((a, b) => a - b)).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(quantize(1, 12)).toBe(1);
    expect(quantize(0.999, 12)).toBeCloseTo(5 / 6, 12);
    expect(quantize(1.5, 12)).toBe(1);
    expect(quantize(-0.2, 12)).toBe(0);
  });
});

describe("ease: CSS and presets", () => {
  it("gives smooth presets their cubic-bezier() at every length", () => {
    for (const p of PRESETS.filter((x) => !x.twos)) for (const n of DURATIONS) expect(cssEase(p, n)).toBe(cssCurve(p.curve));
    expect(cssEase(DEFAULT_PRESET, 12)).toBe("cubic-bezier(0.16, 1, 0.3, 1)");
    expect(cssCurve([0.123456, 0, 0.5, 1])).toBe("cubic-bezier(0.123, 0, 0.5, 1)");
  });

  it("steps On twos as a linear() easing that holds each drawing for two frames", () => {
    const twos = preset("twos");
    const f = bezier(twos.curve);
    const css = cssEase(twos, 12);
    expect(css.startsWith("linear(")).toBe(true);
    expect(css.endsWith(", 1 100%)")).toBe(true);
    const stops = css.slice("linear(".length, -1).split(", ");
    // Six held drawings, then the final "1 100%".
    expect(stops).toHaveLength(7);
    expect(stops[0]).toBe("0 0% 16.667%");
    stops.slice(0, 6).forEach((s, i) => {
      const [v, from, to] = s.split(" ");
      expect(+v).toBeCloseTo(f(i / 6), 4);
      expect(parseFloat(from)).toBeCloseTo((i / 6) * 100, 2);
      expect(parseFloat(to)).toBeCloseTo(((i + 1) / 6) * 100, 2);
    });
  });

  it("falls back to steps() for On twos where linear() is missing", () => {
    expect(cssEase(preset("twos"), 12, false)).toBe("steps(6, end)");
    expect(cssEase(preset("twos"), 6, false)).toBe("steps(3, end)");
  });

  it("has unique preset keys and Expo out as the default", () => {
    const keys = PRESETS.map((p) => p.key);
    expect(new Set(keys).size).toBe(keys.length);
    expect(DEFAULT_PRESET.key).toBe("expo");
    expect(DEFAULT_PRESET.curve).toEqual([0.16, 1, 0.3, 1]);
  });

  it("the timing store falls back to the default curve on the server", () => {
    expect(typeof window).toBe("undefined");
    expect(timing.get()).toBe(DEFAULT_PRESET);
    const f = bezier(DEFAULT_PRESET.curve);
    for (const t of [0, 0.2, 0.5, 0.9, 1]) {
      expect(timing.ease(t)).toBeCloseTo(f(t), 9);
      expect(timing.smooth(t)).toBeCloseTo(f(t), 9);
    }
    expect(timing.css()).toBe(cssCurve(DEFAULT_PRESET.curve));
  });
});

/* ---------- layout.ts ---------- */

const SHAPES: Shape[] = ["wide", "land", "square", "tall"];
const MODES = Object.keys(COLUMNS) as Mode[];

/** "land* tall" as pieces; a trailing * marks a featured piece. */
const seq = (s: string): Piece[] =>
  s
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => ({ shape: w.replace("*", "") as Shape, featured: w.endsWith("*") }));

/** Each row as its cells' [col, span, drop]. */
const grid = (rows: Row[]) => rows.map((r) => r.cells.map((c) => [c.col, c.span, c.drop]));

/** A small seeded generator (mulberry32), so the sequences are the same on every run. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SEQUENCES: Piece[][] = (() => {
  const out: Piece[][] = [];
  for (const withFeatured of [false, true])
    for (let len = 0; len <= 30; len++)
      for (let seed = 1; seed <= 6; seed++) {
        const r = rng(len * 101 + seed * 7 + (withFeatured ? 5000 : 0));
        out.push(Array.from({ length: len }, () => ({ shape: SHAPES[Math.floor(r() * SHAPES.length)], featured: withFeatured && r() < 0.35 })));
      }
  // Runs of a single shape, which reach the trio of verticals and the mirrored pairs.
  for (const shape of SHAPES) for (let len = 0; len <= 30; len++) out.push(Array.from({ length: len }, (_, i) => ({ shape, featured: i % 3 === 0 })));
  return out;
})();

describe("layout: properties over many sequences", () => {
  it("places every piece exactly once and never reorders them", () => {
    for (const pieces of SEQUENCES)
      for (const mode of MODES)
        for (const opener of [false, true]) {
          const order = compose(pieces, mode, { opener }).flatMap((r) => r.cells.map((c) => c.index));
          expect(order).toEqual(pieces.map((_, i) => i));
        }
  });

  it("keeps every cell inside the grid and cells in a row apart", () => {
    for (const pieces of SEQUENCES)
      for (const mode of MODES)
        for (const opener of [false, true])
          for (const row of compose(pieces, mode, { opener })) {
            expect(["start", "end"]).toContain(row.align);
            row.cells.forEach((c, k) => {
              expect(c.col).toBeGreaterThanOrEqual(1);
              expect(c.span).toBeGreaterThanOrEqual(1);
              expect(c.col + c.span - 1).toBeLessThanOrEqual(COLUMNS[mode]);
              expect([0, 1, 2]).toContain(c.drop);
              const next = row.cells[k + 1];
              if (next) expect(c.col + c.span - 1).toBeLessThan(next.col);
            });
          }
  });

  it("never gives a featured landscape the small slot of a desk pair", () => {
    let landPairs = 0;
    for (const pieces of SEQUENCES)
      for (const opener of [false, true])
        for (const row of compose(pieces, "desk", { opener })) {
          if (row.cells.length !== 2) continue;
          const [a, b] = row.cells;
          const [pa, pb] = [pieces[a.index], pieces[b.index]];
          if (pa.shape === "land" && pb.shape === "land") {
            landPairs++;
            if (pa.featured && pb.featured) expect([a.span, b.span]).toEqual([5, 5]);
            else if (pa.featured) expect(a.span).toBeGreaterThan(b.span);
            else if (pb.featured) expect(b.span).toBeGreaterThan(a.span);
          }
          // Against any partner, a featured landscape is at least as big.
          if (pa.shape === "land" && pa.featured) expect(a.span).toBeGreaterThanOrEqual(b.span);
          if (pb.shape === "land" && pb.featured) expect(b.span).toBeGreaterThanOrEqual(a.span);
        }
    expect(landPairs).toBeGreaterThan(20);
  });

  it("place() gives every piece a spot in every screen class, matching compose()", () => {
    for (const pieces of SEQUENCES)
      for (const opener of [false, true]) {
        const out = place(pieces, { opener });
        expect(out).toHaveLength(pieces.length);
        out.forEach((p) => expect(Object.keys(p).sort()).toEqual([...MODES].sort()));
        for (const mode of MODES)
          compose(pieces, mode, { opener }).forEach((r, ri) =>
            r.cells.forEach((c) => expect(out[c.index][mode]).toEqual({ row: ri + 1, col: c.col, span: c.span, drop: c.drop, align: r.align })),
          );
      }
  });
});

describe("layout: the desk rows", () => {
  const desk = (s: string, opener = false) => compose(seq(s), "desk", { opener });

  it("gives a wide piece all ten columns", () => {
    expect(grid(desk("wide"))).toEqual([[[1, 10, 0]]]);
  });

  it("staggers three verticals at columns 2, 5 and 8", () => {
    expect(grid(desk("tall tall tall"))).toEqual([[[2, 3, 0], [5, 3, 2], [8, 3, 1]]]);
  });

  it("pairs a landscape with a vertical or a square, aligned to the end", () => {
    const lt = desk("land tall");
    expect(grid(lt)).toEqual([[[1, 7, 0], [8, 3, 0]]]);
    expect(lt[0].align).toBe("end");
    expect(grid(desk("land square"))).toEqual([[[1, 6, 0], [8, 3, 0]]]);
  });

  it("drops the second of two squares, then mirrors the next pair", () => {
    const rows = desk("square square square square");
    expect(grid(rows)).toEqual([
      [[1, 4, 0], [6, 4, 1]],
      [[2, 4, 1], [7, 4, 0]],
    ]);
    expect(rows.map((r) => r.align)).toEqual(["start", "start"]);
  });

  it("gives the featured landscape the big side of a landscape pair", () => {
    expect(grid(desk("land* land"))).toEqual([[[1, 6, 0], [8, 3, 0]]]);
    expect(grid(desk("land land*"))).toEqual([[[1, 3, 0], [5, 6, 0]]]);
    expect(grid(desk("land* land*"))).toEqual([[[1, 5, 0], [6, 5, 0]]]);
    // Unfeatured pairs swap their big side row by row.
    expect(grid(desk("land land land land"))).toEqual([
      [[1, 6, 0], [8, 3, 0]],
      [[1, 3, 0], [5, 6, 0]],
    ]);
  });

  it("offsets single pieces, alternating a lone landscape between columns 3 and 1", () => {
    expect(grid(desk("land wide land wide"))).toEqual([[[3, 8, 0]], [[1, 10, 0]], [[1, 8, 0]], [[1, 10, 0]]]);
    expect(grid(desk("square"))).toEqual([[[4, 4, 0]]]);
    expect(grid(desk("square wide"))[0]).toEqual([[4, 4, 0]]);
    expect(grid(desk("tall"))).toEqual([[[4, 3, 0]]]);
  });

  it("opens with a full-width landscape only when asked to", () => {
    expect(grid(desk("land tall", true))).toEqual([[[1, 10, 0]], [[4, 3, 0]]]);
    expect(grid(desk("land tall"))).toEqual([[[1, 7, 0], [8, 3, 0]]]);
    // Only a landscape opens, and only the first piece.
    expect(grid(desk("square square", true))).toEqual(grid(desk("square square")));
    expect(grid(desk("wide land tall", true))).toEqual([[[1, 10, 0]], [[1, 7, 0], [8, 3, 0]]]);
  });
});

describe("layout: phone and shapes", () => {
  it("pairs small shapes two by two on a phone and gives landscape and wide the full width", () => {
    expect(grid(compose(seq("tall square land wide square tall"), "phone"))).toEqual([
      [[1, 2, 0], [3, 2, 0]],
      [[1, 4, 0]],
      [[1, 4, 0]],
      [[1, 2, 0], [3, 2, 0]],
    ]);
  });

  it("reads the shape from the frame's ratio", () => {
    expect(shapeOf(2.39)).toBe("wide");
    expect(shapeOf(16 / 9)).toBe("land");
    expect(shapeOf(1)).toBe("square");
    expect(shapeOf(0.8)).toBe("square");
    expect(shapeOf(9 / 16)).toBe("tall");
  });
});

/* ---------- ident.ts ---------- */

describe("ident: fitting the name", () => {
  /** The widest line of the best split, found by trying every split. */
  function bruteWidest(widths: number[], space: number, k: number): number {
    const line = (a: number, b: number) => widths.slice(a, b).reduce((s, w) => s + w, 0) + space * (b - a - 1);
    const rec = (start: number, left: number): number => {
      if (left === 1) return line(start, widths.length);
      let best = Infinity;
      for (let end = start + 1; end <= widths.length - left + 1; end++) best = Math.min(best, Math.max(line(start, end), rec(end, left - 1)));
      return best;
    };
    return rec(0, Math.min(k, widths.length));
  }

  it("splits words where the widest line is smallest", () => {
    expect(partition([4, 1, 1, 2], 0.25, 2)).toEqual({ breaks: [1, 4], widest: 4.5 });
    expect(partition([1, 1, 4], 0.25, 2)).toEqual({ breaks: [2, 3], widest: 4 });
    expect(partition([5], 0.3, 2)).toEqual({ breaks: [1], widest: 5 });
    expect(partition([2, 3], 0.5, 1)).toEqual({ breaks: [2], widest: 5.5 });
    const r = rng(42);
    for (let i = 0; i < 200; i++) {
      const widths = Array.from({ length: 2 + Math.floor(r() * 4) }, () => 0.5 + r() * 4);
      for (const k of [2, 3]) expect(partition(widths, 0.2, k).widest).toBeCloseTo(bruteWidest(widths, 0.2, k), 9);
    }
  });

  it("keeps a single word on one line", () => {
    const fit = fitName("Mira", "archivo");
    expect(fit).toEqual({ one: textEm("Mira", "archivo", TRACK.archivo), two: null, breakBelow: null });
  });

  it("breaks onto two lines only when that makes the name at least 1.35 times bigger", () => {
    const names = ["Mira Kapoor", "Jo Abercrombie-Fitzwilliam", "Anaya Rao Sen", "Al Montgomeryshire", "Ravi Shankar Iyer"];
    const outcomes = new Set<boolean>();
    for (const face of ["archivo", "bodoni"])
      for (const name of names) {
        const t = TRACK[face];
        const words = name.split(" ");
        const one = textEm(name, face, t);
        const best = partition(
          words.map((w) => textEm(w, face, t)),
          textEm(" ", face, t),
          2,
        );
        const fit = fitName(name, face);
        expect(fit.one).toBeCloseTo(one, 9);
        const breaks = one / best.widest >= 1.35;
        outcomes.add(breaks);
        if (breaks) {
          expect(fit.two?.em).toBeCloseTo(best.widest, 9);
          expect(fit.two?.lines).toEqual([words.slice(0, best.breaks[0]).join(" "), words.slice(best.breaks[0]).join(" ")]);
          expect(fit.breakBelow).toBe(Math.round((NAME_MAX * one) / 1.35));
        } else {
          expect(fit.two).toBeNull();
          expect(fit.breakBelow).toBeNull();
        }
      }
    // The list covers both outcomes.
    expect([...outcomes].sort()).toEqual([false, true]);
  });

  it("breaks Mira Kapoor at the space, below a width of 190 * one / 1.35", () => {
    const fit = fitName("  Mira   Kapoor ", "archivo");
    expect(NAME_MAX).toBe(190);
    expect(fit.two?.lines).toEqual(["Mira", "Kapoor"]);
    expect(fit.breakBelow).toBe(Math.round((190 * fit.one) / 1.35));
  });
});

describe("ident: the resolve", () => {
  it("travels the font axes linearly from the first frame to rest", () => {
    for (const face of Object.keys(PATHS)) {
      expect(axesAt(face, 0)).toEqual(PATHS[face].from);
      expect(axesAt(face, 1)).toEqual(PATHS[face].to);
      const mid = axesAt(face, 0.25);
      for (const k of Object.keys(PATHS[face].to)) expect(mid[k]).toBeCloseTo(PATHS[face].from[k] + (PATHS[face].to[k] - PATHS[face].from[k]) * 0.25, 9);
    }
    expect(axesAt("unknown", 1)).toEqual(PATHS.archivo.to);
  });

  it("interpolates the natural width between samples and clamps outside them", () => {
    const samples = [
      { e: 0, w: 100 },
      { e: 0.5, w: 120 },
      { e: 1, w: 110 },
    ];
    expect(widthAt(samples, 0)).toBe(100);
    expect(widthAt(samples, 0.25)).toBeCloseTo(110, 9);
    expect(widthAt(samples, 0.5)).toBe(120);
    expect(widthAt(samples, 0.75)).toBeCloseTo(115, 9);
    expect(widthAt(samples, -1)).toBe(100);
    expect(widthAt(samples, 2)).toBe(110);
  });

  it("holds a line at constant width while its letters change shape", () => {
    // A line whose natural width swells and settles along the path.
    const natural = (e: number) => 600 + 80 * Math.sin(Math.PI * e) - 50 * e;
    const samples = [0, 0.25, 0.5, 0.75, 1].map((e) => ({ e, w: natural(e) }));
    const target = widthAt(samples, 1);
    const chars = 11;
    const f = bezier(DEFAULT_PRESET.curve);
    const widths: number[] = [];
    for (let frame = 0; frame <= 24; frame++) {
      const w = widthAt(samples, f(frame / 24));
      widths.push(w);
      expect(Math.abs(w + holdTracking(target, w, chars) * chars - target)).toBeLessThan(0.5);
    }
    // The letters really did change width, so the hold is doing work.
    expect(Math.max(...widths) - Math.min(...widths)).toBeGreaterThan(20);
  });
});

/* ---------- metrics.ts ---------- */

describe("metrics: textEm", () => {
  it("sums advance widths in em", () => {
    expect(textEm("", "archivo")).toBe(0);
    expect(textEm(" ", "archivo")).toBeCloseTo(0.177, 9);
    expect(textEm(" ", "bodoni")).toBeCloseTo(0.25, 9);
    for (const face of ["archivo", "bodoni"]) expect(textEm("Kapoor", face)).toBeCloseTo([..."Kapoor"].reduce((s, ch) => s + textEm(ch, face), 0), 9);
  });

  it("counts other characters by kind: wide ones 1em, marks on a letter nothing, the rest 0.6em", () => {
    expect(textEm("\u4e2d", "archivo")).toBe(1);
    expect(textEm("\u5c71\u7530\u592a\u90ce", "archivo")).toBe(4);
    expect(textEm("\uae40\ubbfc\uc900", "bodoni")).toBe(3);
    expect(textEm("\u30eb\u30fc\u30b7\u30fc\u30fb\u30ea\u30e5\u30fc", "archivo")).toBe(8);
    expect(textEm("\u{1F3AC}", "bodoni")).toBe(0.6);
    expect(textEm("ab\u4e2d", "bodoni")).toBeCloseTo(textEm("ab", "bodoni") + 1, 9);
    expect(textEm("e\u0301", "archivo", 0.05)).toBeCloseTo(textEm("e", "archivo", 0.05), 9);
  });

  it("adds tracking once per character", () => {
    for (const face of ["archivo", "bodoni"]) expect(textEm("Mira", face, 0.05) - textEm("Mira", face)).toBeCloseTo(0.2, 9);
  });

  it("gives a real name a positive, finite width in both faces", () => {
    for (const face of ["archivo", "bodoni"]) {
      const w = textEm("Mira Kapoor", face);
      expect(Number.isFinite(w)).toBe(true);
      expect(w).toBeGreaterThan(0);
    }
  });
});

/* ---------- data.ts ---------- */

let nextId = 0;
/** A project with every field filled; `over` sets the ones a test cares about. */
function project(over: Partial<PortfolioProject> = {}): PortfolioProject {
  nextId++;
  return {
    id: `p${nextId}`,
    editor_id: "editor-1",
    title: `Piece ${nextId}`,
    client_name: null,
    category: null,
    year: null,
    role: null,
    description: null,
    video_url: null,
    thumbnail_url: null,
    aspect: "16:9",
    featured: false,
    published: true,
    sort_order: nextId,
    ...over,
  };
}

const siteOf = (projects: PortfolioProject[], base = "/s/mira"): SiteData => ({
  editor: {} as Editor,
  projects,
  testimonials: [],
  products: [],
  ...resolveTheme("keyframe", null),
  base,
});

const itemsOf = (...over: Partial<PortfolioProject>[]) => workItems(siteOf(over.map((o) => project(o))));

const YT = "https://www.youtube.com/watch?v=dQw4w9WgXcQ";
const YT_POSTER = "https://i.ytimg.com/vi/dQw4w9WgXcQ/maxresdefault.jpg";
const VIMEO = "https://vimeo.com/76979871";
const file = (k: number): Partial<PortfolioProject> => ({ video_url: `https://cdn.example.com/cut-${k}.mp4` });

describe("data: workItems", () => {
  it("numbers the projects from 1 in the editor's order and links them under the site base", () => {
    const list = workItems(siteOf([project({ id: "a" }), project({ id: "b" }), project({ id: "c" })]));
    expect(list.map((i) => i.n)).toEqual([1, 2, 3]);
    expect(list.map((i) => i.id)).toEqual(["a", "b", "c"]);
    expect(list[0].href).toBe("/s/mira/work/a");
    expect(workItems(siteOf([project({ id: "x" })], ""))[0].href).toBe("/work/x");
  });

  it("reads each piece's shape from its aspect", () => {
    const aspects = ["16:9", "9:16", "1:1", "4:5", "2.39:1"] as const;
    const list = itemsOf(...aspects.map((aspect) => ({ aspect })));
    expect(list.map((i) => i.shape)).toEqual(["land", "tall", "square", "square", "wide"]);
    list.forEach((it, k) => expect(it.ratio).toBe(ratioOf({ aspect: aspects[k] })));
  });

  it("plays only direct video files", () => {
    const list = itemsOf(file(1), { video_url: "/templates/x.mp4" }, { video_url: YT }, { video_url: VIMEO }, { video_url: null });
    expect(list.map((i) => i.video)).toEqual(["https://cdn.example.com/cut-1.mp4", "/templates/x.mp4", null, null, null]);
  });

  it("falls back to YouTube's poster for a YouTube link with no still of its own", () => {
    const [yt, short, own, vimeo, direct] = itemsOf(
      { video_url: YT },
      { video_url: "https://youtu.be/dQw4w9WgXcQ" },
      { video_url: YT, thumbnail_url: "https://cdn.example.com/still.jpg" },
      { video_url: VIMEO },
      file(1),
    );
    expect(yt.thumb).toBe(YT_POSTER);
    expect(short.thumb).toBe(YT_POSTER);
    expect(own.thumb).toBe("https://cdn.example.com/still.jpg");
    expect(vimeo.thumb).toBeNull();
    expect(direct.thumb).toBeNull();
  });

  it("trims the client and category and treats blanks as missing", () => {
    const [it] = itemsOf({ client_name: "  Nike ", category: "   " });
    expect(it.client).toBe("Nike");
    expect(it.category).toBeNull();
  });
});

describe("data: caption, categories, clients", () => {
  it("captions with what is there and leaves out what is missing", () => {
    expect(caption({ client: "Nike", category: "Motion design", year: 2026 })).toBe("Nike \u00b7 Motion design, 2026");
    expect(caption({ client: "Nike", category: null, year: null })).toBe("Nike");
    expect(caption({ client: null, category: "Motion design", year: 2026 })).toBe("Motion design, 2026");
    expect(caption({ client: null, category: null, year: null })).toBe("");
  });

  it("lists categories most used first, ties by first appearance, ignoring case", () => {
    const list = itemsOf(
      { category: "Title design" },
      { category: "Motion" },
      { category: "motion" },
      { category: "Brand" },
      { category: "Type" },
      { category: "BRAND" },
      { category: null },
    );
    expect(categories(list)).toEqual([
      { key: "motion", label: "Motion", count: 2 },
      { key: "brand", label: "Brand", count: 2 },
      { key: "title design", label: "Title design", count: 1 },
      { key: "type", label: "Type", count: 1 },
    ]);
  });

  it("offers no categories unless there are at least two", () => {
    expect(categories(itemsOf({ category: "Motion" }, { category: "MOTION" }, { category: null }))).toEqual([]);
    expect(categories(itemsOf({}, {}))).toEqual([]);
    expect(categories([])).toEqual([]);
  });

  it("names clients newest first, each once ignoring case, up to max", () => {
    const projects = [
      project({ client_name: "Nike", year: 2024 }),
      project({ client_name: "Apple", year: 2026 }),
      project({ client_name: "nike", year: 2026 }),
      project({ client_name: null, year: 2026 }),
      project({ client_name: "  ", year: 2025 }),
      project({ client_name: "Sony", year: null }),
      project({ client_name: "Adidas", year: 2025 }),
    ];
    expect(clientsOf(projects)).toEqual(["Apple", "nike", "Adidas", "Sony"]);
    expect(clientsOf(projects, 2)).toEqual(["Apple", "nike"]);
    const many = Array.from({ length: 20 }, (_, i) => project({ client_name: `Client ${i}`, year: 2000 + i }));
    expect(clientsOf(many)).toHaveLength(12);
    expect(clientsOf(many)[0]).toBe("Client 19");
  });
});

describe("data: reelPlan", () => {
  it("cuts the uploads together when there is a showreel link and at least one file", () => {
    const items = itemsOf({ thumbnail_url: "https://cdn.example.com/a.jpg" }, file(1));
    expect(reelPlan(YT, items)).toEqual({ kind: "cut", shots: [items[1]], full: embedFor(YT) });
  });

  it("shows a link alone as a poster: YouTube's, else a featured still, else the first still, else none", () => {
    const stills = itemsOf({ featured: true, thumbnail_url: "https://cdn.example.com/f.jpg" }, { thumbnail_url: "https://cdn.example.com/a.jpg" });
    expect(reelPlan(YT, stills)).toEqual({ kind: "poster", full: embedFor(YT), poster: YT_POSTER });

    const featured = itemsOf({ featured: true }, { thumbnail_url: "https://cdn.example.com/a.jpg" }, { featured: true, thumbnail_url: "https://cdn.example.com/f.jpg" });
    expect(reelPlan(VIMEO, featured)).toEqual({ kind: "poster", full: embedFor(VIMEO), poster: "https://cdn.example.com/f.jpg" });

    const plain = itemsOf({}, { thumbnail_url: "https://cdn.example.com/a.jpg" }, { thumbnail_url: "https://cdn.example.com/b.jpg" });
    expect(reelPlan(VIMEO, plain)).toEqual({ kind: "poster", full: embedFor(VIMEO), poster: "https://cdn.example.com/a.jpg" });
    expect(reelPlan("https://cdn.example.com/reel.mp4", plain)).toEqual({ kind: "poster", full: { kind: "video", src: "https://cdn.example.com/reel.mp4" }, poster: "https://cdn.example.com/a.jpg" });

    expect(reelPlan(VIMEO, itemsOf({}, {}))).toEqual({ kind: "poster", full: embedFor(VIMEO), poster: null });
    expect(reelPlan(VIMEO, [])).toEqual({ kind: "poster", full: embedFor(VIMEO), poster: null });
  });

  it("cuts two or more files without a link", () => {
    const items = itemsOf(file(1), {}, file(2));
    for (const none of [null, undefined, ""]) expect(reelPlan(none, items)).toEqual({ kind: "cut", shots: [items[0], items[2]], full: null });
  });

  it("shows no reel otherwise", () => {
    expect(reelPlan(null, itemsOf(file(1), {}))).toBeNull();
    expect(reelPlan(null, [])).toBeNull();
    // A link that cannot be embedded counts as no link.
    expect(reelPlan("https://example.com/about", itemsOf(file(1)))).toBeNull();
  });

  it("cuts at most eight files, the first in the editor's order", () => {
    const items = itemsOf(...Array.from({ length: 12 }, (_, k) => (k % 4 === 3 ? {} : file(k))));
    const files = items.filter((i) => i.video);
    expect(files.length).toBeGreaterThan(8);
    for (const link of [null, YT]) {
      const plan = reelPlan(link, items);
      expect(plan?.kind).toBe("cut");
      expect(plan?.kind === "cut" && plan.shots).toEqual(files.slice(0, 8));
    }
  });
});

/* ---------- registry.ts ---------- */

describe("registry: the keyframe theme", () => {
  it("maps retired keys to their replacements", () => {
    const r = (palette: string, display: string) => {
      const t = resolveTheme("keyframe", { palette, display });
      return [t.palette.key, t.display.key];
    };
    expect(r("comp", "gothic")).toEqual(["night", "archivo"]);
    expect(r("plate", "anybody")).toEqual(["paper", "archivo"]);
    expect(r("klein", "gothic")).toEqual(["paper", "archivo"]);
    expect(r("concrete", "bodoni")).toEqual(["concrete", "bodoni"]);
  });

  it("falls back to the first palette and display for unknown keys", () => {
    const t = resolveTheme("keyframe", { palette: "nope", display: "nope" });
    expect(t.template.key).toBe("keyframe");
    expect(t.palette).toBe(t.template.palettes[0]);
    expect(t.display).toBe(t.template.displays[0]);
    const none = resolveTheme("keyframe", null);
    expect([none.palette.key, none.display.key]).toEqual([t.palette.key, t.display.key]);
  });

  it("offers three palettes and two display faces", () => {
    const { template } = resolveTheme("keyframe", null);
    expect(template.palettes).toHaveLength(3);
    expect(template.displays).toHaveLength(2);
  });
});

/* ---------- shared.tsx ---------- */

describe("shared: embedFor", () => {
  it("plays a root-relative file shipped with the app as a video", () => {
    expect(embedFor("/templates/x.mp4")).toEqual({ kind: "video", src: "/templates/x.mp4" });
    expect(embedFor("https://cdn.example.com/a.MOV?x=1")).toEqual({ kind: "video", src: "https://cdn.example.com/a.MOV?x=1" });
  });

  it("still turns YouTube and Vimeo links into iframes", () => {
    expect(embedFor(YT)).toEqual({ kind: "iframe", src: "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0&modestbranding=1" });
    expect(embedFor("https://youtu.be/dQw4w9WgXcQ")).toEqual({ kind: "iframe", src: "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0&modestbranding=1" });
    expect(embedFor(VIMEO)).toEqual({ kind: "iframe", src: "https://player.vimeo.com/video/76979871?dnt=1&title=0&byline=0" });
  });

  it("returns null for nothing it can embed", () => {
    expect(embedFor(null)).toBeNull();
    expect(embedFor("")).toBeNull();
    expect(embedFor("https://example.com/about")).toBeNull();
  });
});

/* ---------- keyframe.css ---------- */

describe("keyframe.css: default timing", () => {
  const css = readFileSync(new URL("../../frontend/templates/keyframe/keyframe.css", import.meta.url), "utf8");

  it("starts on the same curve as ease.ts", () => {
    expect(css).toContain(`--kf-curve: ${cssCurve(DEFAULT_PRESET.curve)}`);
    expect(css).toContain(`--kf-ease: ${cssEase(DEFAULT_PRESET, 12)}`);
    expect(css).toContain(`--kf-e12: ${cssCurve(DEFAULT_PRESET.curve)}`);
    for (const n of DURATIONS) expect(css).toContain(`--kf-e${n}: ${cssEase(DEFAULT_PRESET, n)}`);
  });

  it("states each frame length in milliseconds at 24 fps", () => {
    const lengths = [...css.matchAll(/--kf-(\d+)f:\s*(\d+)ms/g)];
    expect(lengths.length).toBeGreaterThan(0);
    for (const [, n, ms] of lengths) expect(+ms).toBe(frames(+n));
  });
});

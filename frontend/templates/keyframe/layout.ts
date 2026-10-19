/**
 * The row composer behind Keyframe's work grid.
 *
 * Walks the pieces in the editor's own order (it never reorders), looks at
 * the next one to three and their real shapes, and picks a row from a small
 * set of hand-designed shapes: big and small pairs that swap sides, a
 * staggered trio of verticals, a scope-wide piece on its own, a single piece
 * offset to leave deliberate empty columns. The result reads as a curated
 * layout instead of a uniform card grid, for any mix of 16:9, 9:16, 1:1,
 * 4:5 and 2.39:1 work.
 *
 * One layout per screen class: desk (the 10 content columns of the 12
 * column grid), tab (8 columns) and phone (4 columns). The page renders all
 * three as CSS custom properties and media queries pick one, so the server
 * markup is final and nothing is measured.
 */

export type Shape = "wide" | "land" | "square" | "tall";
export type Mode = "desk" | "tab" | "phone";
export type Piece = { shape: Shape; featured?: boolean };
/** Start column (1-based) and span; drop is how many rhythm steps the piece sits lower than the row's top. */
export type Cell = { index: number; col: number; span: number; drop: 0 | 1 | 2 };
export type Row = { cells: Cell[]; align: "start" | "end" };

export const COLUMNS: Record<Mode, number> = { desk: 10, tab: 8, phone: 4 };

/** 2.39:1 is wide, 16:9 is land(scape), 1:1 and 4:5 are square, 9:16 is tall. */
export function shapeOf(ratio: number): Shape {
  if (ratio >= 2) return "wide";
  if (ratio > 1.2) return "land";
  if (ratio >= 0.75) return "square";
  return "tall";
}

type Slot = [col: number, span: number, drop?: 0 | 1 | 2];
type Take = { n: number; slots: Slot[]; align: Row["align"] };

/**
 * Picks the row that starts at piece i. `flip` alternates between the two
 * mirror images of a pair so consecutive rows swap their big side.
 */
function desk(p: Piece[], i: number, flip: boolean, opener: boolean): Take {
  const a = p[i], b = p[i + 1], c = p[i + 2];
  const one = (s: Slot): Take => ({ n: 1, slots: [s], align: "start" });
  if (a.shape === "wide") return one([1, 10]);
  if (opener && a.shape === "land") return one([1, 10]);
  if (a.shape === "tall" && b?.shape === "tall" && c?.shape === "tall") return { n: 3, slots: [[2, 3], [5, 3, 2], [8, 3, 1]], align: "start" };
  if (b && b.shape !== "wide") {
    const pair = (x: Slot, y: Slot, align: Row["align"] = "end"): Take => ({ n: 2, slots: [x, y], align });
    const k = `${a.shape}+${b.shape}`;
    switch (k) {
      case "tall+tall":
        return flip ? pair([3, 3, 2], [7, 3], "start") : pair([2, 3], [6, 3, 2], "start");
      case "land+tall":
        return pair([1, 7], [8, 3]);
      case "tall+land":
        return pair([1, 3], [5, 6]);
      case "land+land": {
        if (a.featured && b.featured) return pair([1, 5], [6, 5]);
        // The featured piece always takes the big side.
        const bigFirst = a.featured ? true : b.featured ? false : !flip;
        return bigFirst ? pair([1, 6], [8, 3]) : pair([1, 3], [5, 6]);
      }
      case "land+square":
        return b.featured && !a.featured ? pair([1, 5], [7, 4]) : pair([1, 6], [8, 3]);
      case "square+land":
        return a.featured && !b.featured ? pair([1, 4], [6, 5]) : pair([2, 3], [6, 5]);
      case "square+square":
        return flip ? pair([2, 4, 1], [7, 4], "start") : pair([1, 4], [6, 4, 1], "start");
      case "square+tall":
        return pair([1, 4], [6, 3]);
      case "tall+square":
        return pair([2, 3], [6, 4]);
    }
  }
  if (a.shape === "land") return one(flip ? [1, 8] : [3, 8]);
  if (a.shape === "square") return one([4, 4]);
  return one([4, 3]);
}

function tab(p: Piece[], i: number): Take {
  const a = p[i], b = p[i + 1];
  const one = (s: Slot): Take => ({ n: 1, slots: [s], align: "start" });
  if (a.shape === "wide" || (a.shape === "land" && (!b || b.shape === "wide" || b.shape === "land"))) return one([1, 8]);
  if (b && b.shape !== "wide") {
    const pair = (x: Slot, y: Slot, align: Row["align"] = "end"): Take => ({ n: 2, slots: [x, y], align });
    switch (`${a.shape}+${b.shape}`) {
      case "tall+tall":
      case "square+square":
        return pair([1, 4], [5, 4, 1], "start");
      case "land+tall":
      case "land+square":
        return pair([1, 5], [6, 3]);
      case "tall+land":
      case "square+land":
        return pair([1, 3], [4, 5]);
      case "square+tall":
        return pair([1, 4], [5, 3]);
      case "tall+square":
        return pair([1, 3], [4, 4]);
    }
  }
  if (a.shape === "square") return one([1, 5]);
  if (a.shape === "tall") return one([1, 4]);
  return one([1, 8]);
}

function phone(p: Piece[], i: number): Take {
  const a = p[i], b = p[i + 1];
  const small = (s: Shape) => s === "tall" || s === "square";
  if (small(a.shape) && b && small(b.shape)) return { n: 2, slots: [[1, 2], [3, 2]], align: "start" };
  return { n: 1, slots: [a.shape === "tall" ? [1, 3] : [1, 4]], align: "start" };
}

/**
 * Lays the pieces out in rows for one screen class. `opener` gives the
 * first piece a full row on desktop when nothing big (a reel) sits above
 * the grid and that piece is landscape.
 */
export function compose(pieces: Piece[], mode: Mode, { opener = false } = {}): Row[] {
  const rows: Row[] = [];
  let flip = false;
  for (let i = 0; i < pieces.length; ) {
    const t = mode === "desk" ? desk(pieces, i, flip, opener && i === 0) : mode === "tab" ? tab(pieces, i) : phone(pieces, i);
    rows.push({ align: t.align, cells: t.slots.map(([col, span, drop = 0], k) => ({ index: i + k, col, span, drop })) });
    if (t.n > 1 || pieces[i].shape === "land") flip = !flip;
    i += t.n;
  }
  return rows;
}

/** Where each piece sits in every screen class, ready to print as CSS custom properties. */
export type Placement = Record<Mode, { row: number; col: number; span: number; drop: number; align: Row["align"] }>;

export function place(pieces: Piece[], opts: { opener?: boolean } = {}): Placement[] {
  const out: Placement[] = pieces.map(() => ({}) as Placement);
  (Object.keys(COLUMNS) as Mode[]).forEach((mode) =>
    compose(pieces, mode, opts).forEach((r, ri) => r.cells.forEach((c) => (out[c.index][mode] = { row: ri + 1, col: c.col, span: c.span, drop: c.drop, align: r.align }))),
  );
  return out;
}

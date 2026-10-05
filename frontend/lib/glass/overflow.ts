/**
 * Ink overflow and backdrop refraction.
 *
 * Chromium anchors the user space of a `backdrop-filter: url(#…)` filter at
 * the top-left corner of the element's ink overflow, not its border box. The
 * backdrop itself stays put, so anything the element paints beyond its left
 * or top edge (an outer box-shadow, an outline, a child sticking out) slides
 * the filter region and the displacement map right and down by that much: the
 * refraction lands in the wrong place and a band along the left and top edges
 * is left unfiltered. Plain CSS `backdrop-filter: blur()` and element-level
 * `filter: url()` are not affected.
 *
 * Compensating would bake the bug into our geometry and break the day it is
 * fixed, so refracting glass instead paints nothing outside itself: it clips
 * its content and casts its shadow from a sibling. `outerReach` lets
 * development builds catch a stylesheet that breaks that rule.
 */

export type Reach = { left: number; top: number };

/** Split a CSS list on top-level commas (commas inside rgb(), color-mix() and so on stay put). */
function splitTopLevel(list: string) {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < list.length; i++) {
    const c = list[i];
    if (c === "(") depth++;
    else if (c === ")") depth = Math.max(0, depth - 1);
    else if (c === "," && depth === 0) {
      parts.push(list.slice(start, i));
      start = i + 1;
    }
  }
  parts.push(list.slice(start));
  return parts.map((p) => p.trim()).filter(Boolean);
}

/**
 * How far a computed `box-shadow` paints past the element's left and top
 * edges, in px, using Chromium's extent for a blur (three standard deviations,
 * with the deviation half the blur radius). Inset shadows paint inside and
 * count for nothing. Expects computed values, where every length is in px.
 */
export function shadowReach(boxShadow: string): Reach {
  const reach = { left: 0, top: 0 };
  if (!boxShadow || boxShadow === "none") return reach;
  for (const shadow of splitTopLevel(boxShadow)) {
    // Drop colour functions first so their numbers aren't read as lengths.
    const bare = shadow.replace(/[a-z-]+\([^()]*(?:\([^()]*\)[^()]*)*\)/gi, " ");
    if (/\binset\b/i.test(bare)) continue;
    const [x = 0, y = 0, blur = 0, spread = 0] = (bare.match(/-?\d*\.?\d+(?:e-?\d+)?px/gi) ?? []).map(parseFloat);
    const extent = Math.max(0, blur) * 1.5 + spread;
    reach.left = Math.max(reach.left, extent - x);
    reach.top = Math.max(reach.top, extent - y);
  }
  return { left: Math.max(0, Math.ceil(reach.left)), top: Math.max(0, Math.ceil(reach.top)) };
}

/** Everything a style paints past the left and top edges: outer shadows plus the outline. */
export function outerReach(style: Pick<CSSStyleDeclaration, "boxShadow" | "outlineStyle" | "outlineWidth" | "outlineOffset">): Reach {
  const r = shadowReach(style.boxShadow);
  if (style.outlineStyle && style.outlineStyle !== "none") {
    const o = Math.max(0, (parseFloat(style.outlineWidth) || 0) + (parseFloat(style.outlineOffset) || 0));
    r.left = Math.max(r.left, Math.ceil(o));
    r.top = Math.max(r.top, Math.ceil(o));
  }
  return r;
}

/**
 * The platform icon set: drawn for Dailies on a 24px grid, 1.8px strokes,
 * round caps and joins. One source for both renderings:
 *
 *  - <Icon> draws the glyph inline with currentColor (buttons, inline UI).
 *  - <DepthIcon> uses it as a mask for its lit, extruded layers.
 *
 * Markup only (no colour): the stroke is applied by the wrapper.
 */
export const GLYPHS = {
  overview:
    '<rect x="3.5" y="3.5" width="7" height="7" rx="2"/><rect x="13.5" y="3.5" width="7" height="7" rx="2"/><rect x="3.5" y="13.5" width="7" height="7" rx="2"/><rect x="13.5" y="13.5" width="7" height="7" rx="2"/>',
  clients:
    '<circle cx="9" cy="8" r="3.2"/><path d="M3.5 19.5c.6-3.3 2.9-5.2 5.5-5.2s4.9 1.9 5.5 5.2"/><circle cx="16.8" cy="9" r="2.5"/><path d="M15.9 14.2c2.4-.2 4.3 1.3 4.8 4.4"/>',
  invoices:
    '<path d="M6 3.5h12v17l-2-1.3-2 1.3-2-1.3-2 1.3-2-1.3-2 1.3z"/><path d="M9 8h6M9 11.5h6M9 15h3.5"/>',
  messages:
    '<path d="M4 7a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3h-6.5L6 20.5V17a2 2 0 0 1-2-2z"/><path d="M8.5 9.5h7M8.5 12.5h4.5"/>',
  site:
    '<rect x="3" y="4.5" width="18" height="15" rx="2.5"/><path d="M3 9h18"/><path d="M6 6.8h.01M8.4 6.8h.01"/>',
  work:
    '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M10.2 9.4v5.2l4.4-2.6z"/>',
  shop:
    '<path d="M5.2 8.5h13.6l-1 11.5H6.2z"/><path d="M9 8.5V7a3 3 0 0 1 6 0v1.5"/>',
  settings:
    '<path d="M4 7h9M18 7h2M4 17h4M13 17h7"/><circle cx="15.5" cy="7" r="2.3"/><circle cx="10.5" cy="17" r="2.3"/>',
  play: '<circle cx="12" cy="12" r="9"/><path d="M10.2 8.8l5 3.2-5 3.2z"/>',
  watermark:
    '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M6.5 15.5l4-7M10.5 15.5l4-7M14.5 15.5l3-5.3"/>',
  note: '<path d="M12 21s-6.5-5.4-6.5-10.8a6.5 6.5 0 0 1 13 0C18.5 15.6 12 21 12 21z"/><circle cx="12" cy="10.2" r="2.2"/>',
  versions: '<path d="M12 3.5l8.5 4.6-8.5 4.6-8.5-4.6z"/><path d="M3.5 12.4l8.5 4.6 8.5-4.6"/><path d="M3.5 16.3l8.5 4.6 8.5-4.6"/>',
  approve: '<circle cx="12" cy="12" r="9"/><path d="M8.2 12.3l2.6 2.6 5-5.4"/>',
  rupee: '<path d="M7 4.5h10M7 9h10M7 4.5h3.6a4.4 4.4 0 0 1 0 8.8H7l7.6 6.7"/>',
  unlock: '<rect x="5" y="11" width="14" height="9.5" rx="2.5"/><path d="M8.5 11V7.8a3.5 3.5 0 0 1 6.9-.9"/><path d="M12 14.8v2"/>',
  lock: '<rect x="5" y="11" width="14" height="9.5" rx="2.5"/><path d="M8.5 11V7.8a3.5 3.5 0 0 1 7 0V11"/><path d="M12 14.8v2"/>',
  retainer:
    '<path d="M4.5 11.5a7.5 7.5 0 0 1 13-4.6l1.6 1.6"/><path d="M19.5 4.5v4h-4"/><path d="M19.5 12.5a7.5 7.5 0 0 1-13 4.6l-1.6-1.6"/><path d="M4.5 19.5v-4h4"/>',
  templates: '<rect x="3.5" y="4" width="17" height="16" rx="2.5"/><path d="M3.5 9.5h17M9.5 9.5V20"/>',
  globe:
    '<circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3c2.5 2.5 3.8 5.5 3.8 9s-1.3 6.5-3.8 9c-2.5-2.5-3.8-5.5-3.8-9S9.5 5.5 12 3z"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  mail: '<rect x="3.5" y="5.5" width="17" height="13" rx="2.5"/><path d="M4.5 7.5l7.5 5.5 7.5-5.5"/>',
  card: '<rect x="3" y="5.5" width="18" height="13" rx="2.5"/><path d="M3 10h18M7 15h3"/>',
  arrow: '<path d="M5 12h14M13.5 6.5L19 12l-5.5 5.5"/>',
  external: '<path d="M7 17L17 7M9 7h8v8"/>',
  signout: '<path d="M14 4.5h3.5a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H14"/><path d="M10.5 8L6.5 12l4 4M6.5 12h9"/>',
  timeline: '<path d="M3.5 17h17"/><path d="M8 13V9M12 13V6M16 13v-3"/><circle cx="12" cy="17" r="1.8"/>',
  shield: '<path d="M12 3.5l7 2.8v5.4c0 4.3-2.9 7.6-7 9.3-4.1-1.7-7-5-7-9.3V6.3z"/><path d="M9 12.2l2.2 2.2 4-4.4"/>',
  close: '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  copy: '<rect x="8.5" y="8.5" width="11.5" height="11.5" rx="2.5"/><path d="M15.5 8.5V6.5a2.5 2.5 0 0 0-2.5-2.5H6.5A2.5 2.5 0 0 0 4 6.5V13a2.5 2.5 0 0 0 2.5 2.5h2"/>',
  upload: '<path d="M12 15.5V4.5M7.5 9L12 4.5 16.5 9"/><path d="M4.5 15v2.5a2.5 2.5 0 0 0 2.5 2.5h10a2.5 2.5 0 0 0 2.5-2.5V15"/>',
  download: '<path d="M12 4.5v11M7.5 11l4.5 4.5 4.5-4.5"/><path d="M4.5 15v2.5a2.5 2.5 0 0 0 2.5 2.5h10a2.5 2.5 0 0 0 2.5-2.5V15"/>',
  trash: '<path d="M4.5 7h15M10 4h4M6.5 7l.8 11.2a2 2 0 0 0 2 1.8h5.4a2 2 0 0 0 2-1.8L17.5 7"/>',
  command: '<path d="M9 6.5a2.5 2.5 0 1 0-2.5 2.5H17.5A2.5 2.5 0 1 0 15 6.5v11a2.5 2.5 0 1 0 2.5-2.5H6.5A2.5 2.5 0 1 0 9 17.5z"/>',
} as const;

export type GlyphName = keyof typeof GLYPHS;

const OPEN = (stroke: string, width: number) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round">`;

const masks = new Map<string, string>();

/** CSS `url(...)` of the glyph as a black-on-transparent SVG, for mask-image. */
export function glyphMask(name: GlyphName, weight = 1.8) {
  const key = `${name}:${weight}`;
  let m = masks.get(key);
  if (!m) {
    m = `url("data:image/svg+xml,${encodeURIComponent(OPEN("black", weight) + GLYPHS[name] + "</svg>")}")`;
    masks.set(key, m);
  }
  return m;
}

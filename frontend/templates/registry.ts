/**
 * Portfolio template registry. Each template is its own design system
 * (palette + type + layout + motion), not a reskin. Editors customise only
 * inside the curated set below (see DECISIONS.md D-10), plus the settings
 * each template declares for its own words, photos and colours (D-40).
 */
import { COLOR_GROUP, applyColors, resolveSettings, type Group, type Settings } from "./settings";
import { TIMECODE_SETTINGS } from "./timecode/settings";
import { CONTACT_SHEET_SETTINGS } from "./contact-sheet/settings";
import { BROADCAST_SETTINGS } from "./broadcast/settings";
import { KEYFRAME_SETTINGS } from "./keyframe/settings";
import { DAYDREAM_SETTINGS } from "./daydream/settings";

export type Palette = { key: string; name: string; bg: string; fg: string; accent: string; muted: string; line: string };
export type DisplayFace = { key: string; name: string };

export type TemplateMeta = {
  key: string;
  name: string;
  tagline: string;
  description: string;
  palettes: Palette[];
  displays: DisplayFace[];
  /** Palette and display keys a template has retired, mapped to their replacements, so a saved theme still resolves. */
  aliases?: Record<string, string>;
  /** What an editor can change on this template, drawn as its editor in the dashboard. */
  settings: Group[];
};

export const TEMPLATES: TemplateMeta[] = [
  {
    key: "timecode",
    name: "Timecode",
    tagline: "Your site as a timeline.",
    description:
      "Dark, cinematic, and built like an edit bay. A canvas-drawn timeline scrubs with the scroll, the work plays as clips on tracks, and every section is stamped with running timecode.",
    palettes: [
      { key: "ember", name: "Ember", bg: "#0c0b0a", fg: "#f2ede4", accent: "#ff5a1f", muted: "#8a837a", line: "#2a2622" },
      { key: "phosphor", name: "Phosphor", bg: "#060d09", fg: "#dff6e7", accent: "#3dff8f", muted: "#6f8a79", line: "#16261c" },
      { key: "tungsten", name: "Tungsten", bg: "#111014", fg: "#ece5d8", accent: "#ffb000", muted: "#8b8578", line: "#26242b" },
    ],
    displays: [
      { key: "serif", name: "Instrument Serif" },
      { key: "condensed", name: "Anton" },
    ],
    settings: TIMECODE_SETTINGS,
  },
  {
    key: "contact-sheet",
    name: "Contact Sheet",
    tagline: "Your site as a darkroom proof.",
    description:
      "Warm paper, grease-pencil marks and a film strip that advances frame by frame as you scroll. Editorial, asymmetric, and quietly obsessive about type.",
    palettes: [
      { key: "paper", name: "Paper", bg: "#eee8dc", fg: "#1b1814", accent: "#c8341c", muted: "#7a7166", line: "#cfc6b6" },
      { key: "cyanotype", name: "Cyanotype", bg: "#e4ebee", fg: "#0e2740", accent: "#1f5fbf", muted: "#5d7082", line: "#c3cfd6" },
      { key: "silver", name: "Silver", bg: "#e8e8e4", fg: "#121212", accent: "#e0301e", muted: "#6c6c68", line: "#cbcbc5" },
    ],
    displays: [
      { key: "fraunces", name: "Fraunces" },
      { key: "syne", name: "Syne" },
    ],
    settings: CONTACT_SHEET_SETTINGS,
  },
  {
    key: "broadcast",
    name: "Broadcast",
    tagline: "Your site as a title sequence.",
    description:
      "Loud, typographic and kinetic. Oversized split-flap headlines, a live signal-bar hero drawn in SVG, and a work index that reads like a broadcast rundown.",
    palettes: [
      { key: "signal", name: "Signal", bg: "#f4f1ea", fg: "#0a0a0a", accent: "#2b3cff", muted: "#6b6860", line: "#0a0a0a" },
      { key: "night", name: "Night", bg: "#0a0a0a", fg: "#f4f1ea", accent: "#ff3d7f", muted: "#77746c", line: "#f4f1ea" },
      { key: "acid", name: "Acid", bg: "#e9ff3b", fg: "#0a0a0a", accent: "#0a0a0a", muted: "#4e5510", line: "#0a0a0a" },
    ],
    displays: [
      { key: "grotesk", name: "Bricolage Grotesque" },
      { key: "mono", name: "Space Mono" },
    ],
    settings: BROADCAST_SETTINGS,
  },
  {
    key: "keyframe",
    name: "Keyframe",
    tagline: "Holds still so the work can move.",
    description:
      "Made for motion designers. A quiet page on a strict grid with one type family, and timing you can feel: the name resolves once and docks into the header, the work lays itself out from each piece's real shape and plays when you look at it, and every move runs on one curve.",
    palettes: [
      { key: "paper", name: "Paper", bg: "#f2f0eb", fg: "#141413", accent: "#2741d9", muted: "#6b6862", line: "#d9d6cf" },
      { key: "concrete", name: "Concrete", bg: "#d3d1cb", fg: "#121211", accent: "#121211", muted: "#4f4d48", line: "#b9b7b0" },
      { key: "night", name: "Night", bg: "#11100f", fg: "#ece8e0", accent: "#f2a93b", muted: "#948f86", line: "#2a2826" },
    ],
    displays: [
      { key: "archivo", name: "Archivo" },
      { key: "bodoni", name: "Bodoni Moda" },
    ],
    settings: KEYFRAME_SETTINGS,
    aliases: { comp: "night", plate: "paper", klein: "paper", gothic: "archivo", anybody: "archivo" },
  },
  {
    key: "daydream",
    name: "Daydream",
    tagline: "Your desk, floating in a peach sky.",
    description:
      "A painted desk in the clouds where every object says something. Scroll and the camera dives into the laptop, whose screen turns into your selected work. Then your path year by year, an About with a drawn editor who watches the cursor, and a paper plane visitors throw into your mailbox.",
    palettes: [
      { key: "peach", name: "Peach", bg: "#fbe6d9", fg: "#2b3236", accent: "#e0774f", muted: "#6f6a66", line: "#ecd2c2" },
      { key: "rose", name: "Rose", bg: "#f8e1e1", fg: "#2f2a33", accent: "#d4566a", muted: "#74656b", line: "#ebc9cb" },
      { key: "sand", name: "Sand", bg: "#f3e9d8", fg: "#2c2a25", accent: "#c8742c", muted: "#6e675b", line: "#e2d3bb" },
    ],
    displays: [
      { key: "instrument", name: "Instrument Sans" },
      { key: "fraunces", name: "Fraunces" },
    ],
    settings: DAYDREAM_SETTINGS,
  },
];

export function getTemplate(key: string) {
  return TEMPLATES.find((t) => t.key === key) ?? TEMPLATES[0];
}

/** A template's own settings plus the colour group every template shares. */
export function settingsFor(t: TemplateMeta): Group[] {
  return [...t.settings, COLOR_GROUP];
}

/**
 * The template, its palette and face, and its resolved settings. `saved` is
 * what the editor saved for this template (content.templates[key]); its
 * colours, when set, recolour the palette.
 */
export function resolveTheme(templateKey: string, theme: { palette?: string; display?: string } | null, saved?: unknown) {
  const t = getTemplate(templateKey);
  const key = (k?: string) => (k && t.aliases?.[k]) || k;
  const settings: Settings = resolveSettings(settingsFor(t), saved);
  const palette = applyColors(t.palettes.find((p) => p.key === key(theme?.palette)) ?? t.palettes[0], settings);
  const display = t.displays.find((d) => d.key === key(theme?.display)) ?? t.displays[0];
  return { template: t, palette, display, settings };
}

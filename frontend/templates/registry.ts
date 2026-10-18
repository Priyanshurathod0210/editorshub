/**
 * Portfolio template registry. Each template is its own design system
 * (palette + type + layout + motion), not a reskin. Editors customise only
 * inside the curated set below (see DECISIONS.md D-10).
 */
export type Palette = { key: string; name: string; bg: string; fg: string; accent: string; muted: string; line: string };
export type DisplayFace = { key: string; name: string };

export type TemplateMeta = {
  key: string;
  name: string;
  tagline: string;
  description: string;
  palettes: Palette[];
  displays: DisplayFace[];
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
  },
  {
    key: "keyframe",
    name: "Keyframe",
    tagline: "Your site as a composition.",
    description:
      "Made for motion designers. The name is a live comp of kinetic type, every animation runs on one easing curve visitors can bend in a working graph editor, and the work plays as silent loops in its real aspect ratios.",
    palettes: [
      { key: "comp", name: "Comp", bg: "#0c0b14", fg: "#eeecf8", accent: "#a69cff", muted: "#8b88a6", line: "#25233a" },
      { key: "plate", name: "Plate", bg: "#e7e6e1", fg: "#111113", accent: "#e8226f", muted: "#6c6b66", line: "#cdccc5" },
      { key: "klein", name: "Klein", bg: "#1b2ae0", fg: "#f6f5ef", accent: "#ffd84a", muted: "#b4baff", line: "#3a49ee" },
    ],
    displays: [
      { key: "gothic", name: "Science Gothic" },
      { key: "anybody", name: "Anybody" },
    ],
  },
];

export function getTemplate(key: string) {
  return TEMPLATES.find((t) => t.key === key) ?? TEMPLATES[0];
}

export function resolveTheme(templateKey: string, theme: { palette?: string; display?: string } | null) {
  const t = getTemplate(templateKey);
  const palette = t.palettes.find((p) => p.key === theme?.palette) ?? t.palettes[0];
  const display = t.displays.find((d) => d.key === theme?.display) ?? t.displays[0];
  return { template: t, palette, display };
}

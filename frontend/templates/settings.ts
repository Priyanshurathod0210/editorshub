/**
 * Template settings: each template declares the things an editor may change
 * on it (its words, photos, videos, colours, which sections show), and the
 * dashboard draws its editor from that list. Values are saved per template in
 * editors.content.templates[<template key>], so switching templates and back
 * keeps what was written for each one. Pure data and functions: the server
 * action, the site loader and the dashboard all share this file.
 */
import type { Palette } from "./registry";

type Base = { key: string; label: string; hint?: string };
export type TextField = Base & { kind: "text"; default: string; max: number; lines?: number; placeholder?: string };
export type ToggleField = Base & { kind: "toggle"; default: boolean };
export type SelectField = Base & { kind: "select"; default: string; options: { value: string; label: string }[] };
/** A colour; null keeps the template palette's own. */
export type ColorField = Base & { kind: "color"; default: string | null };
export type ImageField = Base & { kind: "image"; default: string | null };
export type ImagesField = Base & { kind: "images"; default: string[]; max: number };
/** A YouTube, Vimeo or direct video link. */
export type VideoField = Base & { kind: "video"; default: string | null };
/** A web address, or an uploaded PDF (a CV) when `pdf` is set. */
export type LinkField = Base & { kind: "link"; default: string | null; pdf?: boolean; placeholder?: string };
export type ItemField = TextField | ToggleField | SelectField | ColorField | ImageField | ImagesField | VideoField | LinkField;
/** A repeatable set of fields (a list of quotes, slides, cards). */
export type ListField = Base & { kind: "list"; item: string; max: number; fields: ItemField[]; default: Item[] };
export type Field = ItemField | ListField;

/** One panel of the editor: "Header", "Hero", "Contact". */
export type Group = { key: string; title: string; hint?: string; fields: Field[] };

export type Scalar = string | boolean | null | string[];
export type Item = Record<string, Scalar>;
export type Value = Scalar | Item[];
export type Settings = Record<string, Value>;

/** Keys of the colour group every template gets. */
export const COLOR_KEYS = { bg: "color_bg", fg: "color_fg", accent: "color_accent" } as const;

/** Every template can recolour its background, text and accent; the rest of its palette follows. */
export const COLOR_GROUP: Group = {
  key: "colours",
  title: "Colours",
  hint: "Start from a palette above, then change any of these. Muted text and lines are mixed from your choice.",
  fields: [
    { kind: "color", key: COLOR_KEYS.bg, label: "Background", default: null },
    { kind: "color", key: COLOR_KEYS.fg, label: "Text", default: null },
    { kind: "color", key: COLOR_KEYS.accent, label: "Accent", default: null },
  ],
};

const fieldsOf = (groups: Group[]) => groups.flatMap((g) => g.fields);

export function defaults(groups: Group[]): Settings {
  const out: Settings = {};
  for (const f of fieldsOf(groups)) out[f.key] = f.default;
  return out;
}

// Control characters other than tab and newline never belong in a page.
const CTRL = /[\u0000-\u0008\u000b-\u001f\u007f]/g;
const HEX = /^#[0-9a-f]{6}$/i;

/** http(s) addresses, or a file the app itself serves (a root-relative path). */
export function safeLink(v: unknown, max = 1000): string | null {
  if (typeof v !== "string") return null;
  const s = v.trim();
  if (!s || s.length > max) return null;
  if (/^\/(?![/\\])/.test(s)) return /[\s"'<>]/.test(s) ? null : s;
  try {
    const u = new URL(s);
    return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : null;
  } catch {
    return null;
  }
}

function text(v: unknown, f: TextField): string | undefined {
  if (typeof v !== "string") return undefined;
  let s = v.replace(/\r\n?/g, "\n").replace(CTRL, "");
  if (!f.lines || f.lines < 2) s = s.replace(/\s*\n\s*/g, " ");
  // Count characters, not UTF-16 units, so an emoji is never cut in half.
  return [...s.trim()].slice(0, f.max).join("").trim();
}

function scalar(v: unknown, f: ItemField): Scalar | undefined {
  switch (f.kind) {
    case "text":
      return text(v, f);
    case "toggle":
      return typeof v === "boolean" ? v : undefined;
    case "select":
      return typeof v === "string" && f.options.some((o) => o.value === v) ? v : undefined;
    case "color":
      return v === null ? null : typeof v === "string" && HEX.test(v) ? v.toLowerCase() : undefined;
    case "image":
    case "video":
    case "link":
      return v === null || v === "" ? null : (safeLink(v) ?? undefined);
    case "images":
      return Array.isArray(v) ? v.map((x) => safeLink(x)).filter((x): x is string => !!x).slice(0, f.max) : undefined;
  }
}

/**
 * Keeps only what the schema allows: unknown keys go, text is cut to its
 * limit, links must be http(s) or the app's own files, colours must be hex.
 * A value that fails is left out, so the template's default shows instead.
 */
export function sanitize(groups: Group[], raw: unknown): Settings {
  const out: Settings = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
  const r = raw as Record<string, unknown>;
  for (const f of fieldsOf(groups)) {
    if (!(f.key in r)) continue;
    const v = r[f.key];
    if (f.kind === "list") {
      if (!Array.isArray(v)) continue;
      out[f.key] = v.slice(0, f.max).map((it) => {
        const item: Item = {};
        const src = it && typeof it === "object" && !Array.isArray(it) ? (it as Record<string, unknown>) : {};
        for (const sub of f.fields) {
          const s = sub.key in src ? scalar(src[sub.key], sub) : undefined;
          item[sub.key] = s === undefined ? sub.default : s;
        }
        return item;
      });
      continue;
    }
    const s = scalar(v, f);
    if (s !== undefined) out[f.key] = s;
  }
  return out;
}

/** What a template renders with: its defaults, overlaid with what the editor saved. */
export function resolveSettings(groups: Group[], saved: unknown): Settings {
  return { ...defaults(groups), ...sanitize(groups, saved) };
}

/** Typed reads for template code: a missing or mistyped value reads as empty. */
export function reader(s: Settings) {
  return {
    text: (k: string) => (typeof s[k] === "string" ? (s[k] as string) : ""),
    on: (k: string) => s[k] === true,
    link: (k: string) => (typeof s[k] === "string" && s[k] ? (s[k] as string) : null),
    links: (k: string) => (Array.isArray(s[k]) ? (s[k] as unknown[]).filter((x): x is string => typeof x === "string" && !!x) : []),
    list: (k: string) => (Array.isArray(s[k]) ? (s[k] as unknown[]).filter((x): x is Item => !!x && typeof x === "object" && !Array.isArray(x)) : []),
  };
}
export type Reader = ReturnType<typeof reader>;

// ---- colours ---------------------------------------------------------------

const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const hex = (c: number[]) => `#${c.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, "0")).join("")}`;
const mix = (a: string, b: string, t: number) => hex(rgb(a).map((v, i) => v + (rgb(b)[i] - v) * t));

/** How far a colour sits from the background towards the text, 0 to 1. */
function along(bg: string, fg: string, c: string) {
  const [a, b, x] = [rgb(bg), rgb(fg), rgb(c)];
  const d = b.reduce((n, v, i) => n + (v - a[i]) ** 2, 0);
  if (d === 0) return 0.5;
  const t = x.reduce((n, v, i) => n + (v - a[i]) * (b[i] - a[i]), 0) / d;
  return Math.min(1, Math.max(0, t));
}

/**
 * The palette with the editor's own colours. Muted text and lines keep the
 * place the palette gave them between background and text, so a template
 * that draws its rules in the text colour still does.
 */
export function applyColors(p: Palette, s: Settings): Palette {
  const pick = (k: string) => (typeof s[k] === "string" && HEX.test(s[k] as string) ? (s[k] as string) : null);
  const bg = pick(COLOR_KEYS.bg);
  const fg = pick(COLOR_KEYS.fg);
  const accent = pick(COLOR_KEYS.accent);
  if (!bg && !fg && !accent) return p;
  const nb = bg ?? p.bg;
  const nf = fg ?? p.fg;
  const moved = !!(bg || fg);
  return {
    ...p,
    bg: nb,
    fg: nf,
    accent: accent ?? p.accent,
    muted: moved ? mix(nb, nf, along(p.bg, p.fg, p.muted)) : p.muted,
    line: moved ? mix(nb, nf, along(p.bg, p.fg, p.line)) : p.line,
  };
}

/** WCAG contrast ratio of two hex colours, for the dashboard's warning. */
export function contrast(a: string, b: string) {
  const lum = (h: string) => {
    const [r, g, bl] = rgb(h).map((v) => {
      const c = v / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
}

// ---- small builders the templates' schemas share -----------------------------

export const txt = (key: string, label: string, def: string, max: number, more: Partial<TextField> = {}): TextField => ({ kind: "text", key, label, default: def, max, ...more });
export const toggle = (key: string, label: string, def = true, hint?: string): ToggleField => ({ kind: "toggle", key, label, default: def, hint });
export const image = (key: string, label: string, hint?: string, def: string | null = null): ImageField => ({ kind: "image", key, label, hint, default: def });
export const select = (key: string, label: string, def: string, options: [value: string, label: string][], hint?: string): SelectField => ({ kind: "select", key, label, default: def, hint, options: options.map(([value, label]) => ({ value, label })) });

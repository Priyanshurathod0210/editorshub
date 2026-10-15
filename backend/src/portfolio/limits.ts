import type { Editor, EditorContent, PortfolioProject, Testimonial } from "../db/types";

/**
 * Length limits for everything an editor writes that appears on their
 * portfolio. One place, used by the dashboard forms (maxLength and the live
 * counter), the server actions (plain-words errors) and the site loader
 * (graceful clamping of older, longer text). The numbers are chosen so every
 * template keeps its layout: a name that fits the hero on one line, a
 * headline that stays a line or three, an about text that reads as a
 * paragraph rather than an essay.
 *
 * Plain module on purpose: no server-only imports, so client forms can use it.
 */
export const LIMITS = {
  profile: {
    display_name: 40,
    headline: 120,
    bio: 600,
    location: 60,
    contact_email: 200,
  },
  content: {
    availability: 40,
    services: { items: 6, title: 40, body: 160 },
    process: { items: 6, title: 32, body: 140 },
    stats: { items: 4, value: 8, label: 32 },
    socials: { items: 6, label: 24, url: 300 },
    tools: { items: 12, each: 24 },
    showreel_url: 500,
  },
  project: {
    title: 60,
    client_name: 60,
    category: 40,
    role: 60,
    description: 800,
  },
  testimonial: {
    quote: 300,
    author: 60,
    role: 60,
  },
} as const;

/** A "Title | text" list: one item per line. */
export type PairLimit = { items: number; title: number; body: number };

/** Most characters a "Title | text" textarea can legitimately hold (for maxLength). */
export function pairsMaxLength(l: PairLimit) {
  return l.items * (l.title + l.body + 4);
}

/** Thrown for input over a limit; the message is shown to the editor as is. */
export class LimitError extends Error {}

/** Characters as people count them (an emoji is one, not two). */
export function charCount(s: string) {
  return Array.from(s).length;
}

/** Plain-words check for one field. Returns the value for chaining. */
export function within(value: string, max: number, label: string): string {
  const n = charCount(value);
  if (n > max) throw new LimitError(`${label} can be up to ${max} characters. It's ${n} now, so trim ${n - max}.`);
  return value;
}

/**
 * Parse a "Title | text" textarea strictly: too many lines or a line over its
 * limits is an error that names the line, rather than silently cut text.
 */
export function parsePairs(text: string, l: PairLimit, labels: { list: string; title: string; body: string }) {
  const lines = text
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean);
  if (lines.length > l.items) throw new LimitError(`${labels.list} can have up to ${l.items} lines. It has ${lines.length} now.`);
  return lines.map((line, i) => {
    const [a, ...rest] = line.split("|");
    const title = a.trim();
    const body = rest.join("|").trim();
    const where = `${labels.list}, line ${i + 1}`;
    if (charCount(title) > l.title) throw new LimitError(`${where}: the ${labels.title} can be up to ${l.title} characters (it's ${charCount(title)}).`);
    if (charCount(body) > l.body) throw new LimitError(`${where}: the ${labels.body} can be up to ${l.body} characters (it's ${charCount(body)}).`);
    return { a: title, b: body };
  });
}

/**
 * Shorten text that is already longer than its limit (saved before limits
 * existed) without cutting a word in half, ending with an ellipsis.
 */
export function clip(s: string, max: number): string;
export function clip(s: string | null | undefined, max: number): string | null;
export function clip(s: string | null | undefined, max: number) {
  if (s == null) return null;
  const chars = Array.from(s);
  if (chars.length <= max) return s;
  const cut = chars.slice(0, max - 1).join("");
  const space = cut.lastIndexOf(" ");
  const base = space > max * 0.6 ? cut.slice(0, space) : cut;
  return `${base.replace(/[\s.,;:!?|/-]+$/, "")}…`;
}

const clipPairs = <T extends Record<string, string>>(xs: T[] | undefined, n: number, max: { [K in keyof T]: number }) =>
  xs?.slice(0, n).map((x) => Object.fromEntries(Object.entries(x).map(([k, v]) => [k, typeof v === "string" && k in max ? clip(v, max[k as keyof T]) : v])) as T);

/** An editor as the portfolio should show it: every text within its limit. */
export function clampEditor(e: Editor): Editor {
  const p = LIMITS.profile;
  const c = LIMITS.content;
  const content: EditorContent = e.content ?? {};
  return {
    ...e,
    display_name: clip(e.display_name, p.display_name),
    headline: clip(e.headline, p.headline),
    bio: clip(e.bio, p.bio),
    location: clip(e.location, p.location),
    content: {
      ...content,
      availability: content.availability ? clip(content.availability, c.availability) : content.availability,
      services: clipPairs(content.services, c.services.items, { title: c.services.title, body: c.services.body }),
      process: clipPairs(content.process, c.process.items, { title: c.process.title, body: c.process.body }),
      stats: clipPairs(content.stats, c.stats.items, { value: c.stats.value, label: c.stats.label }),
      socials: content.socials?.slice(0, c.socials.items).map((s) => ({ ...s, label: clip(s.label, c.socials.label) })),
      tools: content.tools?.slice(0, c.tools.items).map((t) => clip(t, c.tools.each)),
    },
  };
}

export function clampProject(pr: PortfolioProject): PortfolioProject {
  const l = LIMITS.project;
  return {
    ...pr,
    title: clip(pr.title, l.title),
    client_name: clip(pr.client_name, l.client_name),
    category: clip(pr.category, l.category),
    role: clip(pr.role, l.role),
    description: clip(pr.description, l.description),
  };
}

export function clampTestimonial(t: Testimonial): Testimonial {
  const l = LIMITS.testimonial;
  return { ...t, quote: clip(t.quote, l.quote), author: clip(t.author, l.author), role: clip(t.role, l.role) };
}

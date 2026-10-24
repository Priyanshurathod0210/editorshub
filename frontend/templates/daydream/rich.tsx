import { Fragment, type ReactNode } from "react";

/** `*words*` in an editor's text become bold, the only markup the template reads. */
export function rich(text: string): ReactNode {
  return text.split(/(\*[^*\n]+\*)/g).map((part, i) =>
    part.length > 2 && part.startsWith("*") && part.endsWith("*") ? <b key={i}>{part.slice(1, -1)}</b> : <Fragment key={i}>{part}</Fragment>,
  );
}

export const plain = (text: string) => text.replace(/\*([^*\n]+)\*/g, "$1");

/** Paragraphs split on blank lines. */
export const paragraphs = (t: string | null | undefined) =>
  (t ?? "")
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);

export type Beat = { head: string; body: string[] };

/**
 * A case story from a project's description: an opening, then beats that
 * each start with a "## " line. A description without them is all opening.
 */
export function story(description: string | null | undefined): { lede: string[]; beats: Beat[] } {
  const lede: string[] = [];
  const beats: Beat[] = [];
  for (const block of (description ?? "").split(/\n(?=##\s)/)) {
    const m = block.match(/^##\s+(.+)\n?([\s\S]*)$/);
    if (m) beats.push({ head: m[1].trim(), body: paragraphs(m[2]).map((p) => p.replace(/\s*\n\s*/g, " ")) });
    else lede.push(...paragraphs(block));
  }
  return { lede, beats };
}

export const csv = (s: string, max = 8) =>
  s
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean)
    .slice(0, max);

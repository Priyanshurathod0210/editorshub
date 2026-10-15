"use client";

import { useEffect, useRef, useState } from "react";
import { charCount, pairsMaxLength, type PairLimit } from "@backend/portfolio/limits";

/**
 * Inputs with a length limit (backend/src/portfolio/limits.ts) and a small
 * live counter under them. Uncontrolled, so they behave like the plain inputs
 * they replace (defaultValue, form reset after a successful save).
 */
type Common = { id?: string; name: string; max: number; defaultValue?: string | null; required?: boolean; placeholder?: string; className?: string };

function useLength<T extends HTMLInputElement | HTMLTextAreaElement>(initial: string) {
  const ref = useRef<T>(null);
  const [value, setValue] = useState(initial);
  useEffect(() => {
    const el = ref.current;
    const form = el?.form;
    if (!el || !form) return;
    // A reset (React resets the form after a successful action) restores defaultValue.
    const onReset = () => setTimeout(() => setValue(el.value), 0);
    form.addEventListener("reset", onReset);
    return () => form.removeEventListener("reset", onReset);
  }, []);
  return { ref, value, onInput: (e: React.FormEvent<T>) => setValue(e.currentTarget.value) };
}

function Count({ n, max, note, id }: { n: number; max: number; note?: string | null; id: string }) {
  const tone = n > max || note ? "is-over" : n >= max * 0.9 ? "is-near" : "";
  return (
    <p className={`lim ${tone}`} id={id} aria-live="polite">
      {note && <span className="lim-note">{note}</span>}
      <span className="lim-n">
        {n} / {max}
      </span>
    </p>
  );
}

export function LimitedInput({ type = "text", ...p }: Common & { type?: "text" | "email" }) {
  const { ref, value, onInput } = useLength<HTMLInputElement>(p.defaultValue ?? "");
  const id = p.id ?? p.name;
  return (
    <>
      <input ref={ref} id={id} name={p.name} type={type} defaultValue={p.defaultValue ?? ""} maxLength={p.max} required={p.required} placeholder={p.placeholder} className={p.className ?? "input"} onInput={onInput} aria-describedby={`${id}-count`} />
      <Count n={charCount(value)} max={p.max} id={`${id}-count`} />
    </>
  );
}

export function LimitedText({ rows = 4, ...p }: Common & { rows?: number }) {
  const { ref, value, onInput } = useLength<HTMLTextAreaElement>(p.defaultValue ?? "");
  const id = p.id ?? p.name;
  return (
    <>
      <textarea ref={ref} id={id} name={p.name} rows={rows} defaultValue={p.defaultValue ?? ""} maxLength={p.max} required={p.required} placeholder={p.placeholder} className={p.className ?? "input"} onInput={onInput} aria-describedby={`${id}-count`} />
      <Count n={charCount(value)} max={p.max} id={`${id}-count`} />
    </>
  );
}

/** First problem in a "Title | text" list, in plain words, or null. */
function linesNote(text: string, l: PairLimit, words: { title: string; body: string }) {
  const lines = text.split("\n").map((s) => s.trim()).filter(Boolean);
  for (const [i, line] of lines.entries()) {
    const [a, ...rest] = line.split("|");
    const t = charCount(a.trim());
    const b = charCount(rest.join("|").trim());
    if (t > l.title) return `Line ${i + 1}: ${words.title} ${t}/${l.title}`;
    if (b > l.body) return `Line ${i + 1}: ${words.body} ${b}/${l.body}`;
  }
  return null;
}

/** A "Title | text" textarea: counts lines, and flags the first line over its limits. */
export function LimitedLines({ id, name, limit, defaultValue, rows = 5, className, words = { title: "title", body: "text" } }: { id?: string; name: string; limit: PairLimit; defaultValue?: string; rows?: number; className?: string; words?: { title: string; body: string } }) {
  const { ref, value, onInput } = useLength<HTMLTextAreaElement>(defaultValue ?? "");
  const fid = id ?? name;
  const n = value.split("\n").filter((s) => s.trim()).length;
  const note = linesNote(value, limit, words) ?? (n > limit.items ? `Up to ${limit.items} lines` : null);
  return (
    <>
      <textarea ref={ref} id={fid} name={name} rows={rows} defaultValue={defaultValue ?? ""} maxLength={pairsMaxLength(limit)} className={className ?? "input"} onInput={onInput} aria-describedby={`${fid}-count`} />
      <p className={`lim ${note ? "is-over" : n === limit.items ? "is-near" : ""}`} id={`${fid}-count`} aria-live="polite">
        {note ? <span className="lim-note">{note}</span> : <span className="lim-note">
            {words.title[0].toUpperCase() + words.title.slice(1)} {limit.title}, {words.body} {limit.body} characters
          </span>}
        <span className="lim-n">
          {n} / {limit.items} lines
        </span>
      </p>
    </>
  );
}

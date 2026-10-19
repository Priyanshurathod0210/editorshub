"use client";

import { useEffect, useState } from "react";
import { frames } from "./ease";

type Quote = { id: string; quote: string; author: string; role: string | null };

const bare = (q: string) => q.trim().replace(/^["“”']+|["“”']+$/g, "");

/**
 * Testimonials, one at a time in Lead size, with "1 / 3, Next". Every quote
 * is laid out in the same cell, so the block is as tall as the longest one
 * and changing quotes never moves the page; the change is a 6 frame fade.
 */
export function KfQuotes({ quotes }: { quotes: Quote[] }) {
  const [i, setI] = useState(0);
  const n = quotes.length;
  return (
    <figure className="kf-quotes">
      <div className="kf-q-stack">
        {quotes.map((q, k) => (
          <blockquote key={q.id} className={k === i ? "is-on" : undefined} aria-hidden={k !== i}>
            <p className="kf-q">“{bare(q.quote)}”</p>
            <footer className="kf-q-by">
              {q.author}
              {q.role && <span className="kf-mu">, {q.role}</span>}
            </footer>
          </blockquote>
        ))}
      </div>
      {n > 1 && (
        <p className="kf-q-nav">
          <span className="kf-mu" aria-live="polite">
            {i + 1} / {n}
          </span>
          <button type="button" className="kf-link" onClick={() => setI((i + 1) % n)}>
            Next
          </button>
        </p>
      )}
    </figure>
  );
}

/** Copies the email; says "Copied" for 36 frames. */
export function KfCopy({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (!done) return;
    const t = setTimeout(() => setDone(false), frames(36));
    return () => clearTimeout(t);
  }, [done]);
  return (
    <button
      type="button"
      className="kf-link kf-copy"
      onClick={() =>
        navigator.clipboard
          ?.writeText(text)
          .then(() => setDone(true))
          .catch(() => {})
      }
    >
      <span aria-live="polite">{done ? "Copied" : "Copy"}</span>
    </button>
  );
}

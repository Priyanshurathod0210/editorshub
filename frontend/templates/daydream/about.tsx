"use client";

import { useEffect, useState, type ReactNode } from "react";
import { BUBBLE, SKY } from "./scene";
import { DdPortrait, type Face } from "./portrait";

export type Note = { quote: string; title: string; source: string };

/** Where the note bubbles float around the portrait, in % of its box. */
const SLOTS: [number, number][] = [
  [12, 14],
  [74, 8],
  [86, 44],
  [4, 52],
  [70, 78],
  [14, 84],
];
const TAG_SLOTS = ["tl", "r", "l", "br"];

/**
 * The About section: the portrait in its arch with tags around it and, if
 * the editor wants it, a little game of catching editing notes from the
 * bubbles floating by. Beside it, the words, three cards, the chips and the
 * barbell card.
 */
export function DdAbout({
  title,
  bio,
  photo,
  tags,
  notes,
  cards,
  chips,
  hobby,
}: {
  title: string;
  bio: ReactNode;
  photo: string | null;
  tags: string[];
  notes: Note[];
  cards: { value: string; label: string; feature?: boolean }[];
  chips: string[];
  hobby: { title: string; text: string; steps: string[] } | null;
}) {
  const [caught, setCaught] = useState<number[]>([]);
  const [face, setFace] = useState<Face>("now");
  const last = caught.length ? notes[caught[caught.length - 1]] : null;
  const done = notes.length > 0 && caught.length === notes.length;

  useEffect(() => {
    if (face === "now") return;
    const t = setTimeout(() => setFace("now"), 1400);
    return () => clearTimeout(t);
  }, [face]);

  const catchIt = (i: number) => {
    setCaught((c) => (c.includes(i) ? c : [...c, i]));
    setFace("a");
  };

  return (
    <section id="about" className="dd-about" aria-labelledby="dd-about-h">
      <div className="dd-about-pic">
        {notes.length > 0 && (
          <div className="dd-catch" role="status">
            <span>{caught.length === 0 ? "Catch an editing note" : `${caught.length} of ${notes.length} editing notes`}</span>
            <span className="dd-catch-dots" aria-hidden="true">
              {notes.map((_, i) => (
                <i key={i} className={i < caught.length ? "is-on" : ""} />
              ))}
            </span>
            {done && (
              <button type="button" onClick={() => (setCaught([]), setFace("c"))}>
                Throw them back
              </button>
            )}
          </div>
        )}
        <div className="dd-arch" onPointerEnter={() => face === "now" && setFace("c")}>
          <span className="dd-arch-sky" style={{ backgroundImage: `url("${SKY}")` }} aria-hidden="true" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {photo ? <img className="dd-arch-photo" src={photo} alt="" loading="lazy" decoding="async" /> : <DdPortrait face={face} />}
        </div>
        {tags.map((t, i) => (
          <span key={t} className={`dd-tag dd-tag-${TAG_SLOTS[i]}`}>
            <i aria-hidden="true">{t.charAt(0)}</i>
            {t}
          </span>
        ))}
        {notes.map((n, i) =>
          caught.includes(i) ? null : (
            <button
              key={i}
              type="button"
              className="dd-bubble"
              style={{ left: `${SLOTS[i % SLOTS.length][0]}%`, top: `${SLOTS[i % SLOTS.length][1]}%`, ["--d" as string]: `${-i * 1.7}s` }}
              aria-label={`Catch a note: ${n.title}`}
              onClick={() => catchIt(i)}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={BUBBLE} alt="" />
            </button>
          ),
        )}
        {last && (
          <figure key={caught.length} className="dd-note" aria-live="polite">
            <blockquote>{last.quote}</blockquote>
            <figcaption>
              <strong>{last.title}</strong>
              {last.source && <span>{last.source}</span>}
            </figcaption>
          </figure>
        )}
      </div>

      <div className="dd-about-t">
        <h2 id="dd-about-h">{title}</h2>
        <div className="dd-bio">{bio}</div>
        {cards.length > 0 && (
          <div className="dd-facts">
            {cards.map((c, i) => (
              <div key={i} className={c.feature ? "is-feature" : ""}>
                <strong>{c.value}</strong>
                <span>{c.label}</span>
              </div>
            ))}
          </div>
        )}
        {chips.length > 0 && (
          <ul className="dd-chips">
            {chips.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
        )}
        {hobby && <Barbell {...hobby} />}
      </div>
    </section>
  );
}

/** Tap to load the bar: a plate each side per tap, a step chip lighting with it, and a lift at the end. */
function Barbell({ title, text, steps }: { title: string; text: string; steps: string[] }) {
  const [reps, setReps] = useState(0);
  const max = Math.max(1, steps.length);
  const up = reps >= max;
  useEffect(() => {
    if (!up) return;
    const t = setTimeout(() => setReps(0), 1600);
    return () => clearTimeout(t);
  }, [up]);
  const plates = Math.min(reps, 4);
  return (
    <button type="button" className={`dd-bar${up ? " is-up" : ""}`} onClick={() => setReps((r) => (r >= max ? r : r + 1))} aria-label={`${title}. Tap to load the bar.`}>
      <svg viewBox="0 0 220 110" aria-hidden="true">
        <path d="M30 104V58M190 104V58M24 104h12M184 104h12" className="dd-bar-rack" />
        <g className="dd-bar-lift">
          <path d="M8 52h204" className="dd-bar-pole" />
          {Array.from({ length: plates }, (_, i) => (
            <g key={i} className="dd-bar-plate">
              <rect x={40 + i * 9} y={30 + i * 3} width="7" height={44 - i * 6} rx="2" />
              <rect x={173 - i * 9} y={30 + i * 3} width="7" height={44 - i * 6} rx="2" />
            </g>
          ))}
        </g>
      </svg>
      <span className="dd-bar-t">
        <strong>{title}</strong>
        <span>{text}</span>
        <span className="dd-chips" aria-hidden="true">
          {steps.map((s, i) => (
            <span key={s} className={i < reps ? "is-on" : ""}>
              {s}
            </span>
          ))}
        </span>
      </span>
    </button>
  );
}

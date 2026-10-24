"use client";

import { useEffect, useRef, useState } from "react";
import { clamp } from "../motion-utils";
import { glideTo } from "./chrome";
import { DdPath } from "./path";

export type Milestone = { year: string; when: string; title: string; org: string; text: string; tags: string[]; image: string | null };

const RICH = "(min-width: 900px) and (pointer: fine) and (prefers-reduced-motion: no-preference)";

/**
 * The path so far: one panel per milestone, newest first. With a mouse and
 * room, the section pins and the panels slide past sideways while the plane
 * follows the line and the year scrubber fills; a year in the scrubber
 * glides there. Otherwise the panels stack.
 */
export function DdCareer({ title, note, items }: { title: string; note: string; items: Milestone[] }) {
  const sec = useRef<HTMLElement>(null);
  const view = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const [t, setT] = useState(0);
  const geo = useRef({ top: 0, T: 0, rich: false });

  useEffect(() => {
    const s = sec.current!, v = view.current!, tr = track.current!;
    const mq = matchMedia(RICH);
    let raf = 0;
    const paint = () => {
      raf = 0;
      const g = geo.current;
      if (!g.rich) return;
      const p = g.T ? clamp((scrollY - g.top) / g.T) : 0;
      tr.style.transform = `translate3d(${-p * g.T}px,0,0)`;
      setT(p);
    };
    const measure = () => {
      const rich = mq.matches;
      s.classList.toggle("is-rich", rich);
      const T = rich ? Math.max(0, tr.scrollWidth - v.clientWidth) : 0;
      if (rich) s.style.height = `${v.clientHeight + T}px`;
      else {
        s.style.removeProperty("height");
        tr.style.transform = "";
      }
      geo.current = { top: s.getBoundingClientRect().top + scrollY, T, rich };
      paint();
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(paint);
    };
    const ro = new ResizeObserver(measure);
    ro.observe(v);
    ro.observe(tr);
    mq.addEventListener("change", measure);
    addEventListener("scroll", onScroll, { passive: true });
    measure();
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      mq.removeEventListener("change", measure);
      removeEventListener("scroll", onScroll);
    };
  }, []);

  const n = items.length;
  const at = t * Math.max(0, n - 1);
  const go = (i: number) => {
    const g = geo.current;
    if (g.rich) glideTo(g.top + (n > 1 ? (i / (n - 1)) * g.T : 0));
    else document.getElementById(`dd-ms-${i}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  return (
    <section ref={sec} id="path" className="dd-career" aria-labelledby="dd-career-h">
      <div ref={view} className="dd-career-view">
        <div className="dd-sec-h">
          <h2 id="dd-career-h">{title}</h2>
          {note && <p>{note}</p>}
        </div>
        <div className="dd-career-win">
          <div ref={track} className="dd-career-track">
            <DdPath count={n} progress={t} />
            {items.map((m, i) => {
              const near = clamp(1 - Math.abs(at - i));
              return (
                <article key={i} id={`dd-ms-${i}`} className="dd-ms" style={{ ["--near" as string]: near.toFixed(3) }}>
                  <span className="dd-ms-year" aria-hidden="true">
                    {m.year}
                  </span>
                  {m.image && (
                    <div className="dd-ms-art">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={m.image} alt="" loading="lazy" decoding="async" />
                    </div>
                  )}
                  <div className="dd-ms-t">
                    {m.when && <span className="dd-badge">{m.when}</span>}
                    <h3>{m.title}</h3>
                    {m.org && <p className="dd-ms-org">{m.org}</p>}
                    {m.text && <p>{m.text}</p>}
                    {m.tags.length > 0 && (
                      <ul className="dd-chips">
                        {m.tags.map((x) => (
                          <li key={x}>{x}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </div>
        {n > 1 && (
          <nav className="dd-scrub" aria-label="Years">
            <span className="dd-scrub-fill" style={{ ["--t" as string]: t.toFixed(4) }} aria-hidden="true" />
            {items.map((m, i) => (
              <button key={i} type="button" className={i <= at + 0.02 ? "is-on" : ""} aria-current={Math.round(at) === i ? "step" : undefined} onClick={() => go(i)}>
                <i aria-hidden="true" />
                {m.year || m.when}
              </button>
            ))}
          </nav>
        )}
      </div>
    </section>
  );
}

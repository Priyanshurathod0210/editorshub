"use client";

import { useEffect, useRef, useState } from "react";
import { clamp } from "../motion-utils";
import type { Beat } from "./rich";

/**
 * A case told in acts: the beats on the right and, held beside them, a
 * small map of the acts with a paper plane flying down the dotted line as
 * you read. The act you're in lights up with its heading.
 */
export function DdActs({ beats }: { beats: Beat[] }) {
  const sec = useRef<HTMLElement>(null);
  const map = useRef<HTMLDivElement>(null);
  const line = useRef<SVGPathElement>(null);
  const plane = useRef<SVGGElement>(null);
  const [now, setNow] = useState(0);
  const [d, setD] = useState("");
  const n = beats.length;

  useEffect(() => {
    const s = sec.current!, m = map.current!;
    let raf = 0;
    const shape = () => {
      const boxes = [...m.querySelectorAll<HTMLElement>(".dd-act-box")];
      if (!boxes.length) return;
      const pts = boxes.map((b, i) => [b.offsetLeft + b.offsetWidth * (i % 2 ? 0.7 : 0.3), b.offsetTop + b.offsetHeight * 0.5]);
      const first = boxes[0], lastBox = boxes[boxes.length - 1];
      const all = [[first.offsetLeft + first.offsetWidth * 0.18, first.offsetTop + 10], ...pts, [lastBox.offsetLeft + lastBox.offsetWidth * 0.2, lastBox.offsetTop + lastBox.offsetHeight - 8]];
      setD(all.map(([x, y], i) => `${i ? "L" : "M"} ${x.toFixed(1)} ${y.toFixed(1)}`).join(" "));
    };
    const paint = () => {
      raf = 0;
      const r = s.getBoundingClientRect();
      const p = clamp((innerHeight * 0.5 - r.top) / Math.max(1, r.height));
      const arts = [...s.querySelectorAll<HTMLElement>(".dd-act")];
      let k = 0;
      arts.forEach((a, i) => a.getBoundingClientRect().top < innerHeight * 0.55 && (k = i));
      setNow(k);
      const l = line.current, g = plane.current;
      if (l && g) {
        const L = l.getTotalLength();
        const at = p * L;
        const a = l.getPointAtLength(at), b = l.getPointAtLength(Math.min(L, at + 1));
        g.setAttribute("transform", `translate(${a.x} ${a.y}) rotate(${(Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI})`);
      }
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(paint);
    };
    const ro = new ResizeObserver(() => (shape(), onScroll()));
    ro.observe(m);
    addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      removeEventListener("scroll", onScroll);
    };
  }, []);

  useEffect(() => {
    dispatchEvent(new Event("scroll"));
  }, [d]);

  return (
    <section ref={sec} className="dd-acts">
      <aside className="dd-acts-rail" aria-hidden="true">
        <p className="dd-kick">Told in {n === 1 ? "one act" : `${n} acts`}</p>
        <div ref={map} className="dd-acts-map">
          <svg className="dd-acts-svg">
            {d && (
              <>
                <path ref={line} d={d} className="dd-path-l" />
                <g ref={plane} className="dd-path-p">
                  <path d="M-9 -6 10 0 -9 6 -5 0z" />
                </g>
              </>
            )}
          </svg>
          {beats.map((b, i) => (
            <div key={i} className={`dd-act-box${i === now ? " is-now" : ""}${i < now ? " is-past" : ""}`}>
              <span>Act {i + 1}</span>
              <b>{b.head}</b>
            </div>
          ))}
        </div>
      </aside>
      <div className="dd-acts-body">
        {beats.map((b, i) => (
          <article key={i} className={`dd-act${i === now ? " is-now" : ""}`}>
            <p className="dd-act-k">Act {i + 1}</p>
            <h2>{b.head}</h2>
            {b.body.map((p, k) => (
              <p key={k}>{p}</p>
            ))}
          </article>
        ))}
      </div>
    </section>
  );
}

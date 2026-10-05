"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { clamp, follower, reducedMotion, visibleLoop } from "@/templates/motion-utils";
import type { TemplateMeta } from "@/templates/registry";

/**
 * The template gallery as a film strip that advances sideways while the page
 * scrolls down. Each frame is the real sample site running live in a scaled
 * iframe, loaded only when the strip gets close to the viewport.
 */
export function TemplateStrip({ templates }: { templates: TemplateMeta[] }) {
  const root = useRef<HTMLElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  const [active, setActive] = useState(0);

  useEffect(() => {
    const el = root.current!;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setNear(true), { rootMargin: "100% 0px" });
    io.observe(el);
    // The sample sites render at 1440×900 and are scaled to fit their frame.
    const fit = () => {
      const s = track.current?.querySelector(".lp-reelframe-screen");
      if (s) el.style.setProperty("--k", String(s.clientWidth / 1440));
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(track.current!);
    if (reducedMotion()) return () => (io.disconnect(), ro.disconnect());
    const x = follower(0, 110);
    let last = performance.now();
    let lastActive = -1;
    const stop = visibleLoop(el, (ts) => {
      const dt = Math.min(0.05, (ts - last) / 1000);
      last = ts;
      const r = el.getBoundingClientRect();
      const span = r.height - window.innerHeight;
      x.set(clamp(-r.top / Math.max(1, span)));
      const p = x.step(dt);
      const t = track.current!;
      const max = Math.max(0, t.scrollWidth - t.clientWidth);
      t.style.transform = `translate3d(${(-p * max).toFixed(1)}px,0,0)`;
      el.style.setProperty("--p", p.toFixed(4));
      const a = Math.min(templates.length - 1, Math.round(p * (templates.length - 1)));
      if (a !== lastActive) {
        lastActive = a;
        setActive(a);
      }
    });
    return () => {
      stop();
      io.disconnect();
      ro.disconnect();
    };
  }, [templates.length]);

  return (
    <section ref={root} id="templates" className="lp-strip" style={{ ["--n" as string]: templates.length }}>
      <div className="lp-strip-pin">
        <div className="lp-strip-head">
          <div>
            <p className="lp-eyebrow">
              <span>05</span> Portfolio templates
            </p>
            <h2 className="lp-h2">
              Templates that don&apos;t look <em>like templates.</em>
            </h2>
          </div>
          <p className="lp-strip-sub">Each one is its own design system with hand-built motion. Pick a palette and a typeface from a curated set, so your site always looks considered.</p>
        </div>
        <div className="lp-strip-rail">
          <div ref={track} className="lp-strip-track">
            {templates.map((t, i) => (
              <article key={t.key} className={`lp-reelframe ${i === active ? "is-on" : ""}`}>
                <div className="lp-sprockets" aria-hidden="true" />
                <div className="lp-reelframe-screen" style={{ background: t.palettes[0].bg }}>
                  {near ? (
                    <iframe src={`/demo/${t.key}?embed=1`} title={`${t.name} sample site`} loading="lazy" tabIndex={-1} />
                  ) : null}
                  <Link href={`/demo/${t.key}`} className="lp-reelframe-hit" aria-label={`Open the ${t.name} sample site`} />
                </div>
                <div className="lp-sprockets" aria-hidden="true" />
                <div className="lp-reelframe-cap">
                  <span className="lp-reelframe-n">T/{String(i + 1).padStart(2, "0")}</span>
                  <div>
                    <p className="lp-reelframe-name">{t.name}</p>
                    <p className="lp-reelframe-tag">{t.tagline}</p>
                  </div>
                  <span className="lp-chips">
                    {t.palettes.map((p) => (
                      <i key={p.key} title={p.name} style={{ background: p.accent }} />
                    ))}
                  </span>
                  <Link href={`/demo/${t.key}`} className="lp-reelframe-open">
                    Open sample ↗
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </div>
        <div className="lp-strip-progress" aria-hidden="true">
          <i />
        </div>
      </div>
    </section>
  );
}

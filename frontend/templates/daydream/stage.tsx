"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { clamp, reducedMotion } from "../motion-utils";
import { glideTo } from "./chrome";
import { lerp, lerpQuad, quadTransform, type Quad } from "./geometry";
import { DESK, DESK_ACTIONS, type DeskObject } from "./scene";
import { DdSky } from "./sky";
import { DdPath } from "./path";

export type Card = { id: string; href: string; title: string; blurb: string; chip: string; year: string; stat: string; statLabel: string; meta: string; thumb: string | null; read: string };
export type DeskNote = { name: string; say: string; pop: string };

/** Rich mode: the scroll-in runs only with a mouse, room, and motion allowed. CSS uses the same query. */
const RICH = "(min-width: 900px) and (pointer: fine) and (prefers-reduced-motion: no-preference)";
/** The dive into the screen takes this many screen heights of scrolling. */
const ZOOM = 1.6;

const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/**
 * The hero and the selected work, as one pinned stage. The desk sits under
 * the headline; scrolling dives the camera into the laptop until its screen
 * is the whole window, and the screen was the work section all along. Then
 * the cards slide past sideways while a paper plane follows the dotted line.
 * Without a mouse, or with reduced motion, it's a hero and a list.
 */
export function DdStage({
  headline,
  intro,
  hint,
  jump,
  notes,
  email,
  firstHref,
  latestHref,
  work,
}: {
  headline: string;
  intro: ReactNode;
  hint: string;
  jump: string;
  notes: Record<DeskObject, DeskNote>;
  email: string | null;
  firstHref: string | null;
  latestHref: string | null;
  work: { title: string; note: string; cards: Card[]; rest: { title: string; text: string; label: string; href: string } | null; still: string | null };
}) {
  const stage = useRef<HTMLElement>(null);
  const view = useRef<HTMLDivElement>(null);
  const cam = useRef<HTMLDivElement>(null);
  const art = useRef<HTMLDivElement>(null);
  const ui = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const anchor = useRef<HTMLSpanElement>(null);
  const [progress, setProgress] = useState(0);
  const [tip, setTip] = useState<{ k: DeskObject; x: number; y: number } | null>(null);
  const [pop, setPop] = useState<{ text: string; x: number; y: number; n: number } | null>(null);
  const router = useRouter();
  const seq = useRef(0);

  useEffect(() => {
    const st = stage.current!, vw = view.current!, cm = cam.current!, ar = art.current!, sc = ui.current!, pn = panel.current!, tr = track.current!;
    const mq = matchMedia(RICH);
    let rich = false, W = 0, H = 0, Z = 0, T = 0, top = 0, raf = 0;
    let base = { x: 0, y: 0, w: 0, h: 0 };

    // Where the screen's corners are when the camera is at rest, in window pixels.
    const screenAt = (): Quad => DESK.screen.map(([x, y]) => [base.x + (x / DESK.w) * base.w, base.y + (y / DESK.h) * base.h]) as Quad;

    const measure = () => {
      rich = mq.matches;
      st.classList.toggle("is-rich", rich);
      W = vw.clientWidth;
      H = vw.clientHeight;
      // Measure the desk with the camera at rest.
      cm.style.transform = "";
      const r = ar.getBoundingClientRect();
      const v = vw.getBoundingClientRect();
      base = { x: r.left - v.left, y: r.top - v.top, w: r.width, h: r.height };
      T = rich ? Math.max(0, tr.scrollWidth - W) : 0;
      Z = rich ? H * ZOOM : 0;
      if (rich) st.style.height = `${H + Z + T + H * 0.15}px`;
      else st.style.removeProperty("height");
      top = st.getBoundingClientRect().top + scrollY;
      anchor.current!.style.top = rich ? `${Z}px` : `${pn.offsetTop}px`;
      paint();
    };

    const paint = () => {
      raf = 0;
      const q0 = screenAt();
      // The editing screen always sits in the laptop.
      sc.style.transform = quadTransform(W, H, q0);
      if (!rich) {
        cm.style.transform = pn.style.transform = tr.style.transform = "";
        pn.style.opacity = "";
        return;
      }
      const y = scrollY - top;
      const z = clamp(y / Z);
      const t = T ? clamp((y - Z) / T) : 0;
      // Zoom so the screen finally covers the window. The scale runs on a log
      // curve (each scroll step feels the same) that leans in toward the end.
      const xs = q0.map((p) => p[0]), ys = q0.map((p) => p[1]);
      const sw = Math.max(...xs) - Math.min(...xs), sh = Math.max(...ys) - Math.min(...ys);
      const cx = (Math.max(...xs) + Math.min(...xs)) / 2, cy = (Math.max(...ys) + Math.min(...ys)) / 2;
      const s1 = Math.max(W / sw, H / sh) * 1.04;
      const e = Math.pow(z, 1.25);
      const s = Math.pow(s1, e);
      // The screen's centre travels to the window's centre in step with the zoom.
      const g = s1 > 1 ? (s - 1) / (s1 - 1) : 1;
      const ax = lerp(cx, W / 2, g), ay = lerp(cy, H / 2, g);
      cm.style.transform = `translate3d(${ax - s * cx}px,${ay - s * cy}px,0) scale(${s})`;
      const qz = q0.map(([x, y]) => [ax + s * (x - cx), ay + s * (y - cy)]) as Quad;
      const full: Quad = [
        [0, 0],
        [W, 0],
        [W, H],
        [0, H],
      ];
      const q = lerpQuad(qz, full, smooth(0.55, 1, z));
      const m = quadTransform(W, H, q);
      sc.style.transform = m;
      pn.style.transform = z >= 1 ? "none" : m;
      const show = smooth(0.03, 0.16, z);
      pn.style.opacity = String(show);
      sc.style.opacity = String(1 - smooth(0.12, 0.2, z));
      st.style.setProperty("--z", z.toFixed(4));
      st.classList.toggle("is-in", z >= 1);
      st.classList.toggle("is-diving", z > 0.02);
      tr.style.transform = `translate3d(${-t * T}px,0,0)`;
      setProgress(t);
    };

    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(paint);
    };
    const ro = new ResizeObserver(measure);
    ro.observe(vw);
    ro.observe(tr);
    mq.addEventListener("change", measure);
    window.addEventListener("scroll", onScroll, { passive: true });
    measure();
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      mq.removeEventListener("change", measure);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  const goWork = () => {
    const a = anchor.current;
    if (a) glideTo(a.getBoundingClientRect().top + scrollY);
  };

  const act = (k: DeskObject, e: React.MouseEvent) => {
    const a = DESK_ACTIONS[k];
    const n = notes[k];
    const at = { x: e.clientX, y: e.clientY };
    if (a === "work") return goWork();
    if (a === "first" && firstHref) return router.push(firstHref);
    if (a === "latest" && latestHref) return router.push(latestHref);
    if (a === "copy" && email) {
      navigator.clipboard?.writeText(email).then(
        () => setPop({ text: "Email copied", ...at, n: ++seq.current }),
        () => setPop({ text: email, ...at, n: ++seq.current }),
      );
      return;
    }
    if (n.pop) setPop({ text: n.pop, ...at, n: ++seq.current });
  };

  useEffect(() => {
    if (!pop) return;
    const t = setTimeout(() => setPop(null), reducedMotion() ? 2400 : 1600);
    return () => clearTimeout(t);
  }, [pop]);

  const pct = (v: number, of: number) => `${(v / of) * 100}%`;

  return (
    <section ref={stage} className="dd-stage" aria-label="Introduction and selected work">
      <span ref={anchor} id="work" className="dd-anchor" />
      <div ref={view} className="dd-view">
        <DdSky />
        <div className="dd-intro">
          <h1>{headline}</h1>
          <p>{intro}</p>
        </div>
        <div ref={cam} className="dd-cam">
          <div ref={art} className="dd-art">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={DESK.src} alt="" width={DESK.w} height={DESK.h} fetchPriority="high" />
            {(Object.keys(DESK.objects) as DeskObject[]).map((k) => {
              const [x, y, w, h] = DESK.objects[k];
              const n = notes[k];
              if (!n.say) return null;
              return (
                <button
                  key={k}
                  type="button"
                  className="dd-hot"
                  style={{ left: pct(x, DESK.w), top: pct(y, DESK.h), width: pct(w, DESK.w), height: pct(h, DESK.h) }}
                  aria-label={`${n.name}: ${n.say}`}
                  onPointerEnter={(e) => e.pointerType === "mouse" && setTip({ k, x: x + w / 2, y: y + h })}
                  onPointerLeave={() => setTip(null)}
                  onFocus={() => setTip({ k, x: x + w / 2, y: y + h })}
                  onBlur={() => setTip(null)}
                  onClick={(e) => act(k, e)}
                >
                  <i className="dd-h tl" />
                  <i className="dd-h tr" />
                  <i className="dd-h br" />
                  <i className="dd-h bl" />
                </button>
              );
            })}
            {tip && (
              <div className="dd-tip" role="tooltip" style={{ left: pct(tip.x, DESK.w), top: pct(tip.y, DESK.h) }}>
                <strong>{notes[tip.k].name}</strong>
                {notes[tip.k].say}
              </div>
            )}
          </div>
        </div>
        <div ref={ui} className="dd-ui" aria-hidden="true">
          <EditScreen still={work.still} title={work.cards[0]?.title ?? ""} />
        </div>
        <div ref={panel} className="dd-panel">
          <div className="dd-work">
            <div className="dd-work-h">
              <h2>{work.title}</h2>
              {work.note && <p>{work.note}</p>}
            </div>
            <div ref={track} className="dd-track">
              <DdPath count={work.cards.length + (work.rest ? 1 : 0)} progress={progress} />
              {work.cards.map((c, i) => (
                <WorkCard key={c.id} c={c} i={i} />
              ))}
              {work.rest && (
                <div className="dd-rest">
                  <h3>{work.rest.title}</h3>
                  <p>{work.rest.text}</p>
                  <a href={work.rest.href} className="dd-go" onClick={(e) => (e.preventDefault(), document.getElementById("more")?.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth" }))}>
                    {work.rest.label} <i aria-hidden="true">→</i>
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>
        <div className="dd-hint">
          <button type="button" className="dd-pill dd-hint-b" onClick={goWork}>
            <span className="dd-ring" aria-hidden="true" />
            {hint}
            {jump && <span className="dd-hint-j">{jump}</span>}
          </button>
        </div>
        {pop && (
          <p key={pop.n} className="dd-pop" style={{ left: pop.x, top: pop.y }} role="status">
            {pop.text}
          </p>
        )}
      </div>
    </section>
  );
}

function WorkCard({ c, i }: { c: Card; i: number }) {
  return (
    <article className="dd-card" style={{ ["--i" as string]: i }}>
      <Link href={c.href} className="dd-card-pic" tabIndex={-1} aria-hidden="true">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {c.thumb ? <img src={c.thumb} alt="" loading="lazy" decoding="async" /> : <span className="dd-card-none" />}
        {c.year && <span className="dd-chip dd-chip-y">{c.year}</span>}
        {c.chip && <span className="dd-chip dd-chip-c">{c.chip}</span>}
      </Link>
      <div className="dd-card-t">
        <h3>
          <Link href={c.href}>{c.title}</Link>
        </h3>
        {c.blurb && <p className="dd-card-b">{c.blurb}</p>}
        <div className="dd-card-stat">
          <strong>{c.stat}</strong>
          <span>{c.statLabel}</span>
        </div>
        {c.meta && <p className="dd-card-m">{c.meta}</p>}
        <Link href={c.href} className="dd-go">
          {c.read} <i aria-hidden="true">→</i>
        </Link>
      </div>
    </article>
  );
}

/** The laptop's screen before the dive: an edit in progress, drawn in CSS around the first project's still. */
function EditScreen({ still, title }: { still: string | null; title: string }) {
  return (
    <div className="dd-es">
      <div className="dd-es-bar">
        <i />
        <i />
        <i />
        <span>{title}</span>
      </div>
      <div className="dd-es-bin">
        {[0, 1, 2, 3].map((n) => (
          <span key={n} />
        ))}
      </div>
      <div className="dd-es-view">{still && <span style={{ backgroundImage: `url("${still}")` }} />}</div>
      <div className="dd-es-scope">
        {[0.7, 0.45, 0.85, 0.3, 0.6, 0.5, 0.9, 0.4].map((h, n) => (
          <i key={n} style={{ height: `${h * 100}%` }} />
        ))}
      </div>
      <div className="dd-es-tl">
        {[
          [4, 18, 30, 22, 14],
          [10, 26, 12, 34],
          [2, 40, 20, 24],
        ].map((row, r) => (
          <div key={r} className="dd-es-row">
            {row.map((w, n) => (
              <span key={n} style={{ flexGrow: w }} />
            ))}
          </div>
        ))}
        <div className="dd-es-wave" />
        <i className="dd-es-head" />
      </div>
    </div>
  );
}

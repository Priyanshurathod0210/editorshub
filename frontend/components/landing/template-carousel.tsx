"use client";

/**
 * The template gallery as a 3D cover-flow you can scroll or throw.
 *
 * Position is a continuous index f = scroll index + drag offset. Scrolling the
 * pinned track moves f from the first template to the last; dragging adds an
 * offset with real momentum (release velocity carries it, then a spring snaps
 * to the nearest template). Each card's transform is a pure function of its
 * distance from f, so scroll and drag compose without fighting.
 *
 * Each card shows a still of its sample site (public/templates/<key>.webp,
 * regenerate with scripts/template-posters.mjs when a template's hero
 * changes). On a laptop the card in the centre also runs the real sample
 * live in a scaled iframe. Live samples are expensive: same-origin, so they
 * share this page's main thread, and a 1440 by 900 page re-rendered under a
 * moving 3D transform on every scroll frame. So only the centred card is
 * live (loaded the first time it is centred, hidden and paused with
 * PAUSE_ATTR when it isn't), it shows its still while the cards are moving
 * and comes alive once they settle, and phones get the stills only. Three
 * live iframes moving with the scroll made this section stutter.
 */
import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { TemplateMeta } from "@/templates/registry";
import { Spring, clamp, ease, range } from "@/lib/motion/math";
import { addScene } from "@/lib/motion/scenes";
import { ticker } from "@/lib/motion/ticker";
import { useReducedMotion } from "@/components/motion/hooks";
import { PAUSE_ATTR } from "@/templates/motion-utils";

const FREEZE_CSS = `html[${PAUSE_ATTR}] *, html[${PAUSE_ATTR}] *::before, html[${PAUSE_ATTR}] *::after { animation-play-state: paused !important; }`;

/** Pause or run a same-origin sample; a no-op until its document exists. */
function setLive(frame: HTMLIFrameElement | null | undefined, live: boolean) {
  const doc = frame?.contentDocument;
  if (!frame || !doc?.documentElement || frame.dataset.live === String(live)) return;
  if (!doc.getElementById("dailie-freeze")) {
    const st = doc.createElement("style");
    st.id = "dailie-freeze";
    st.textContent = FREEZE_CSS;
    doc.head?.appendChild(st);
  }
  doc.documentElement.toggleAttribute(PAUSE_ATTR, !live);
  frame.dataset.live = String(live);
}

export function TemplateCarousel({ templates }: { templates: TemplateMeta[] }) {
  const track = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  // Cards whose live sample has been loaded (laptops only).
  const [live, setLiveCards] = useState<ReadonlySet<number>>(() => new Set());
  const reduced = useReducedMotion();
  const n = templates.length;

  useEffect(() => {
    const T = track.current!, St = stage.current!;
    const canRun = !reduced && window.matchMedia("(pointer: fine) and (min-width: 861px)").matches;
    let centre = -1;
    let onScreen = false;
    // While the cards move, the centred card shows its still; the live sample
    // returns once they've been at rest for a moment.
    let moving = false, settle = 0, lastF = 0;
    const seen = new IntersectionObserver(([e]) => {
      onScreen = e.isIntersecting;
      paint();
    });
    seen.observe(St);
    const cards = [...St.querySelectorAll<HTMLElement>("[data-card]")];
    const caps = [...St.querySelectorAll<HTMLElement>("[data-caption]")];

    let cardW = 0;
    const fit = () => {
      cardW = cards[0]?.offsetWidth ?? 0;
      St.style.setProperty("--k", String(cardW / 1440));
    };
    fit();
    const ro = new ResizeObserver(() => {
      fit();
      paint();
    });
    ro.observe(St);

    let scrollF = 0;
    const offset = new Spring(0, { stiffness: 140, ratio: 0.85, precision: 0.0005 });
    let dragging = false;

    const paint = () => {
      const f = clamp(scrollF + offset.value, -0.35, n - 1 + 0.35);
      if (Math.abs(f - lastF) > 0.0005) {
        lastF = f;
        if (!moving) {
          moving = true;
          St.dataset.moving = "";
        }
        window.clearTimeout(settle);
        settle = window.setTimeout(() => {
          moving = false;
          delete St.dataset.moving;
          paint();
        }, 260);
      }
      const gap = cardW * 0.64;
      cards.forEach((c, i) => {
        const d = i - f;
        const a = Math.abs(d);
        const z = -Math.min(a, 2.2) * 260;
        const rot = clamp(-d * 32, -60, 60);
        c.style.transform = `translate3d(${(d * gap).toFixed(1)}px, 0, ${z.toFixed(1)}px) rotateY(${rot.toFixed(2)}deg)`;
        c.style.opacity = String(clamp(1 - Math.max(0, a - 0.6) * 0.55, 0, 1));
        c.style.zIndex = String(100 - Math.round(a * 10));
        c.style.setProperty("--focus", clamp(1 - a).toFixed(3));
        c.toggleAttribute("data-center", a < 0.5);
        c.setAttribute("aria-hidden", a < 0.5 ? "false" : "true");
        setLive(c.querySelector("iframe"), onScreen && !moving && a < 0.5);
        if (a < 0.5 && onScreen && canRun && centre !== i) {
          centre = i;
          setLiveCards((s) => (s.has(i) ? s : new Set(s).add(i)));
        }
        const cap = caps[i];
        const v = clamp(1 - a * 1.8);
        cap.style.opacity = v.toFixed(3);
        cap.style.transform = `translate3d(${(-d * 40).toFixed(1)}px, 0, 0)`;
        cap.style.visibility = v < 0.02 ? "hidden" : "";
      });
      St.style.setProperty("--f", (f / Math.max(1, n - 1)).toFixed(4));
    };

    let stop: (() => void) | null = null;
    const run = () => {
      if (stop) return;
      stop = ticker.add((_t, dt) => {
        const moving = offset.step(dt);
        paint();
        if (!moving && !dragging) {
          stop?.();
          stop = null;
        }
      }, "write");
    };

    const unScene = addScene(T, {
      start: { el: 0, vp: 0 },
      end: { el: 1, vp: 1 },
      update: (p) => {
        scrollF = reduced ? 0 : ease.inOut(range(p, 0.12, 0.88)) * (n - 1);
        paint();
      },
    });

    // Drag with momentum. A press only becomes a drag once it has moved
    // sideways more than it has moved up or down: a tap stays a click on the
    // card's link, and a vertical swipe on a phone stays a page scroll.
    // Pointer capture waits for the drag too; capturing on press retargeted
    // the click to the stage, so the sample sites never opened.
    const SLOP = 8;
    let x0 = 0, y0 = 0, o0 = 0, lastX = 0, lastT = 0, vel = 0, moved = 0;
    let pending = false;
    const down = (e: PointerEvent) => {
      if (e.button !== 0) return;
      pending = true;
      moved = 0;
      x0 = lastX = e.clientX;
      y0 = e.clientY;
      lastT = e.timeStamp;
    };
    const begin = (e: PointerEvent) => {
      pending = false;
      dragging = true;
      // Start from where the finger is now, so the slop doesn't jump the cards.
      x0 = lastX = e.clientX;
      lastT = e.timeStamp;
      o0 = offset.value;
      vel = 0;
      try {
        St.setPointerCapture(e.pointerId);
      } catch {}
      St.dataset.dragging = "";
      run();
    };
    const move = (e: PointerEvent) => {
      if (pending) {
        const dx = Math.abs(e.clientX - x0), dy = Math.abs(e.clientY - y0);
        moved = Math.max(moved, dx);
        if (dy > SLOP && dy >= dx) pending = false; // a scroll, not ours
        else if (dx > SLOP && dx > dy) begin(e);
        return;
      }
      if (!dragging) return;
      const gap = cardW * 0.64 || 1;
      const dx = e.clientX - x0;
      moved = Math.max(moved, SLOP + Math.abs(dx));
      const dt = Math.max(1, e.timeStamp - lastT) / 1000;
      vel = vel * 0.6 + ((-(e.clientX - lastX) / gap) / dt) * 0.4;
      lastX = e.clientX;
      lastT = e.timeStamp;
      let o = o0 - dx / gap;
      // rubber band past the ends
      const f = scrollF + o;
      if (f < 0) o = -scrollF + f * 0.35;
      if (f > n - 1) o = n - 1 - scrollF + (f - (n - 1)) * 0.35;
      offset.jump(o);
    };
    const up = (e: PointerEvent) => {
      pending = false;
      if (!dragging) return;
      dragging = false;
      delete St.dataset.dragging;
      try {
        St.releasePointerCapture(e.pointerId);
      } catch {}
      // A cancelled touch (the browser took the gesture) settles where it is.
      const v = e.type === "pointercancel" ? 0 : vel;
      const target = clamp(Math.round(scrollF + offset.value + clamp(v * 0.22, -1.2, 1.2)), 0, n - 1);
      offset.impulse(v * 0.6);
      offset.set(target - scrollF);
      run();
    };
    // A drag that moved is not a click.
    const click = (e: MouseEvent) => {
      if (moved > SLOP) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    St.addEventListener("pointerdown", down);
    St.addEventListener("pointermove", move);
    St.addEventListener("pointerup", up);
    St.addEventListener("pointercancel", up);
    St.addEventListener("click", click, true);

    return () => {
      stop?.();
      unScene();
      seen.disconnect();
      window.clearTimeout(settle);
      ro.disconnect();
      St.removeEventListener("pointerdown", down);
      St.removeEventListener("pointermove", move);
      St.removeEventListener("pointerup", up);
      St.removeEventListener("pointercancel", up);
      St.removeEventListener("click", click, true);
    };
  }, [n, reduced]);

  return (
    <section ref={track} id="templates" className="tc" data-reduced={reduced ? "" : undefined} style={{ "--n": n } as CSSProperties}>
      <div className="tc-stage">
        <div className="lp-wrap tc-head">
          <p className="lp-kicker">Portfolio templates</p>
          <h2 className="lp-h2">
            Templates that don&apos;t look <em>like templates.</em>
          </h2>
          <p className="lp-lede">Each one is its own design system with hand-built motion. Pick a palette and a typeface from a curated set, so your site always looks considered.</p>
        </div>
        <div ref={stage} className="tc-ring" data-cursor-label="Drag">
          {templates.map((t, i) => (
            <article key={t.key} className="tc-card" data-card style={{ background: t.palettes[0].bg }}>
              <div className="tc-screen">
                {/* eslint-disable-next-line @next/next/no-img-element -- a fixed-size still, no optimisation needed */}
                <img src={`/templates/${t.key}.webp`} alt="" width={1440} height={900} loading="lazy" decoding="async" draggable={false} />
                {live.has(i) ? (
                  <iframe
                    src={`/demo/${t.key}?embed=1`}
                    title={`${t.name} sample site`}
                    tabIndex={-1}
                    onLoad={(e) => {
                      // Start paused unless it's the centred card; the next paint decides.
                      const f = e.currentTarget;
                      delete f.dataset.live;
                      setLive(f, f.closest("[data-center]") !== null);
                      f.dataset.ready = "";
                    }}
                  />
                ) : null}
              </div>
              <Link href={`/demo/${t.key}`} className="tc-hit" aria-label={`Open the ${t.name} sample site`} data-cursor-label="Open" draggable={false} />
            </article>
          ))}
          <div className="tc-caps">
            {templates.map((t, i) => (
              <div key={t.key} className="tc-cap" data-caption>
                <span className="tc-n tabular" aria-hidden="true">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <p className="tc-name">{t.name}</p>
                <p className="tc-tag">{t.tagline}</p>
                <span className="tc-chips" aria-label={`${t.palettes.length} palettes`}>
                  {t.palettes.map((p) => (
                    <i key={p.key} title={p.name} style={{ background: p.accent }} />
                  ))}
                </span>
              </div>
            ))}
          </div>
          <div className="tc-progress" aria-hidden="true">
            <i />
          </div>
        </div>
      </div>
    </section>
  );
}

"use client";

import { Fragment, useEffect, useLayoutEffect, useRef } from "react";
import { useServerInsertedHTML } from "next/navigation";
import { clamp, reducedMotion } from "../motion-utils";
import { axesAt, holdTracking, widthAt } from "./ident";
import { frames, timing } from "./ease";

const SEEN = "kf-intro";

/*
 * Runs while the first HTML is parsed, before the name paints: hides the
 * name until its resolve starts, unless the resolve already ran this session
 * or motion is reduced. It adds a constructed stylesheet instead of touching
 * the DOM, so hydration sees exactly what the server sent, and it lifts
 * itself after 2.5s whatever happens, so a failed script never hides the name
 * (and a late resolve then leaves it at rest instead of hiding it again, for
 * the rest of the session too).
 */
const PRE = `(function(){try{if(sessionStorage.getItem("${SEEN}")||matchMedia("(prefers-reduced-motion: reduce)").matches)return;var s=new CSSStyleSheet();s.replaceSync(".kf-name-ink{opacity:0}");document.adoptedStyleSheets=document.adoptedStyleSheets.concat(s);window.__kfPre=s;setTimeout(function(){s.disabled=true;window.__kfLifted=true;try{sessionStorage.setItem("${SEEN}","1")}catch(e){}},2500)}catch(e){}})()`;

declare global {
  interface Window {
    __kfPre?: CSSStyleSheet;
    __kfLifted?: boolean;
  }
}

const useBeforePaint = typeof window === "undefined" ? useEffect : useLayoutEffect;
const SAMPLES = [0, 0.25, 0.5, 0.75, 1];
const scrollTimeline = () => typeof CSS !== "undefined" && CSS.supports("animation-timeline: scroll()");

/** A Range around an element's text: its box is the font's own height, whatever the line height. */
function textBox(el: Element) {
  const r = document.createRange();
  r.selectNodeContents(el);
  return r.getBoundingClientRect();
}

/**
 * The editor's name, as large as its column allows (sized in CSS from the
 * server's measurements, see ident.ts).
 *
 * Resolve: on the first visit of a session it resolves once over 24 frames
 * on the site's curve, from narrow and light to rest (Bodoni: from heavy
 * and soft into fine hairlines) while the letter spacing compensates frame
 * by frame, so each line's length never changes. It waits for the font, up
 * to 600ms; a late font means no resolve, never a flash of the wrong face.
 *
 * Dock: as the page scrolls, the same name scales and travels into the empty
 * name slot in the header and hands over to it, like a match cut. This
 * component only measures; the motion itself is a scroll-driven CSS
 * animation on the compositor, with a script fallback for browsers without
 * scroll timelines. Reduced motion skips both.
 */
export function KfName({ name, lines, face }: { name: string; lines: [string, string] | null; face: string }) {
  const h1 = useRef<HTMLHeadingElement>(null);
  const ink = useRef<HTMLSpanElement>(null);
  const sent = useRef(false);
  useServerInsertedHTML(() => {
    if (sent.current) return null;
    sent.current = true;
    return <script dangerouslySetInnerHTML={{ __html: PRE }} />;
  });

  /* ---------- Resolve ---------- */
  useBeforePaint(() => {
    const el = ink.current!;
    const pre = window.__kfPre;
    let seen = !!window.__kfLifted;
    try {
      seen ||= !!sessionStorage.getItem(SEEN);
    } catch {}
    if (seen || reducedMotion()) {
      if (pre) pre.disabled = true;
      return;
    }
    el.style.opacity = "0";
    if (pre) pre.disabled = true;
    let raf = 0;
    let gone = false;
    const lineEls = [...el.querySelectorAll<HTMLElement>(".kf-l")];
    const settle = () => {
      el.style.removeProperty("opacity");
      el.style.removeProperty("font-variation-settings");
      el.style.removeProperty("font-weight");
      [el, ...lineEls].forEach((l) => l.style.removeProperty("letter-spacing"));
      try {
        sessionStorage.setItem(SEEN, "1");
      } catch {}
    };
    const pose = (e: number) => {
      const a = axesAt(face, e);
      el.style.fontWeight = String(a.wght);
      el.style.fontVariationSettings = Object.entries(a)
        .filter(([k]) => k !== "wght")
        .map(([k, v]) => `"${k}" ${v.toFixed(2)}`)
        .join(", ");
    };
    const family = getComputedStyle(el).fontFamily.split(",")[0].trim();
    const ready = Promise.race([document.fonts.load(`${axesAt(face, 1).wght} 100px ${family}`).then(() => true), new Promise<boolean>((r) => setTimeout(() => r(false), 600))]).catch(() => false);
    ready.then((ok) => {
      if (gone) return;
      if (!ok || !document.fonts.check(`100px ${family}`)) return settle();
      // Two lines are blocks and hold their own lengths; one line is held as a whole.
      const parts = lineEls.length > 1 && getComputedStyle(lineEls[0]).display === "block" ? lineEls : [el];
      const chars = parts.map((p) => Array.from(p.textContent ?? "").length);
      // Widths in the ink's own space: if the page is already scrolled, the dock has scaled it.
      const k = new DOMMatrix(getComputedStyle(el).transform).a || 1;
      const widthOf = (p: HTMLElement) => (p === el ? p.getBoundingClientRect().width : textBox(p).width) / k;
      const target = parts.map(widthOf);
      parts.forEach((p) => (p.style.letterSpacing = "0px"));
      const samples = parts.map(() => [] as { e: number; w: number }[]);
      for (const e of SAMPLES) {
        pose(e);
        parts.forEach((p, i) => samples[i].push({ e, w: widthOf(p) }));
      }
      const dur = frames(24);
      let start = 0;
      const tick = (now: number) => {
        if (!start) start = now;
        const t = clamp((now - start) / dur);
        const e = timing.ease(t, 24);
        pose(e);
        parts.forEach((p, i) => (p.style.letterSpacing = `${holdTracking(target[i], widthAt(samples[i], e), chars[i]).toFixed(3)}px`));
        // Fades up over the first four frames.
        el.style.opacity = String(clamp((t * 24) / 4));
        if (t < 1) raf = requestAnimationFrame(tick);
        else settle();
      };
      pose(0);
      raf = requestAnimationFrame(tick);
    });
    return () => {
      gone = true;
      cancelAnimationFrame(raf);
      settle();
    };
  }, [face]);

  /* ---------- Dock ---------- */
  useEffect(() => {
    const el = ink.current!;
    const root = el.closest<HTMLElement>(".tpl-kf");
    const slot = root?.querySelector<HTMLElement>(".kf-hd-name-t");
    const bar = root?.querySelector<HTMLElement>(".kf-hd");
    if (!root || !slot || !bar) return;
    const css = scrollTimeline();
    const [first, second] = el.querySelectorAll<HTMLElement>(".kf-l");
    let dock = { x: 0, y: 0, k: 1, d: 300, bar: 240, x2: 0, y2: 0 };
    let gone = false;

    // The heading holds still against the scroll (linear) while the ink eases from its place into the
    // slot, so the travel follows the site curve on screen instead of lagging behind the page.
    const measure = () => {
      const h = h1.current;
      if (gone || !h) return;
      const moved = second ? [el, h, second] : [el, h];
      moved.forEach((n) => {
        n.style.animation = "none";
        n.style.transform = "none";
      });
      const box = el.getBoundingClientRect();
      const line = textBox(first ?? el);
      const target = textBox(slot);
      const top = line.top + window.scrollY;
      // A short page ends the dock where its scroll ends, so the name never stops halfway.
      const d = Math.max(1, Math.min(clamp(window.innerHeight * 0.4, 240, 400), document.documentElement.scrollHeight - window.innerHeight));
      // The bar's ground is solid by the time the page under the name reaches it.
      const barD = clamp(h.getBoundingClientRect().bottom + window.scrollY - bar.offsetHeight, 48, d);
      // Two lines become one on the way: the second moves to where it sits on one line.
      let x2 = 0, y2 = 0;
      if (second && getComputedStyle(second).display === "block") {
        const a = textBox(second);
        first.style.display = second.style.display = "inline";
        const b = textBox(second);
        [first, second].forEach((l) => l.style.removeProperty("display"));
        x2 = b.left - a.left;
        y2 = b.top - a.top;
      }
      dock = { x: target.left - line.left, y: target.top - top, k: target.height / line.height, d, bar: barD, x2, y2 };
      const set = (k: string, v: string) => root.style.setProperty(k, v);
      set("--kf-dock-x", `${dock.x.toFixed(2)}px`);
      set("--kf-dock-y", `${dock.y.toFixed(2)}px`);
      set("--kf-dock-k", dock.k.toFixed(5));
      set("--kf-dock-d", `${Math.round(d)}px`);
      set("--kf-bar-d", `${Math.round(barD)}px`);
      set("--kf-dock-x2", `${x2.toFixed(2)}px`);
      set("--kf-dock-y2", `${y2.toFixed(2)}px`);
      el.style.transformOrigin = `${(line.left - box.left).toFixed(2)}px ${(line.top - box.top).toFixed(2)}px`;
      moved.forEach((n) => {
        n.style.removeProperty("animation");
        n.style.removeProperty("transform");
      });
      if (!css) paint();
    };

    // Fallback for browsers without scroll timelines: the same motion from a scroll listener.
    let raf = 0;
    const paint = () => {
      raf = 0;
      if (reducedMotion()) return;
      const p = clamp(window.scrollY / dock.d);
      const e = timing.smooth(p);
      h1.current!.style.transform = `translateY(${(p * dock.d).toFixed(2)}px)`;
      el.style.transform = `translate(${(dock.x * e).toFixed(2)}px, ${(dock.y * e).toFixed(2)}px) scale(${(1 + (dock.k - 1) * e).toFixed(5)})`;
      // As in the CSS: across over the first half, up from a fifth on, so it never crosses the first line.
      if (second) second.style.transform = `translate(${(dock.x2 * timing.smooth(clamp(p / 0.5))).toFixed(2)}px, ${(dock.y2 * timing.smooth(clamp((p - 0.2) / 0.8))).toFixed(2)}px)`;
      // The hand-over fades the heading, not the ink: the ink's own opacity belongs to the resolve.
      const hand = clamp((p - 0.8) / 0.2);
      h1.current!.style.opacity = p > 0 ? String(1 - hand) : "";
      slot.parentElement!.style.opacity = String(hand);
      // The heading is held in place, so the bar's ground follows the scroll here, as in the CSS.
      root.toggleAttribute("data-kf-docked", window.scrollY > Math.max(0, dock.bar - 48));
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(paint);
    };

    // Reduced motion: the header takes the name once the big one has gone under it. (With motion the
    // scroll animations override this, and the fallback's paint() sets it from the scroll.)
    const io = new IntersectionObserver(([en]) => (css || reducedMotion()) && root.toggleAttribute("data-kf-docked", !en.isIntersecting), { rootMargin: `-${bar.offsetHeight}px 0px 0px 0px` });
    io.observe(h1.current!);

    measure();
    const ro = new ResizeObserver(() => measure());
    ro.observe(h1.current!);
    ro.observe(slot);
    // The page's height sets how far the dock can run.
    ro.observe(root);
    document.fonts.ready.then(() => measure());
    if (!css) window.addEventListener("scroll", onScroll, { passive: true });
    const unsub = timing.subscribe(() => !css && paint());
    return () => {
      gone = true;
      io.disconnect();
      ro.disconnect();
      unsub();
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  const words = lines ?? [name];
  return (
    <h1 ref={h1} className={`kf-name${lines ? " kf-2" : ""}`} aria-label={name}>
      <span ref={ink} className="kf-name-ink" aria-hidden="true">
        {words.map((w, i) => (
          <Fragment key={i}>
            {i > 0 && " "}
            <span className="kf-l">{w}</span>
          </Fragment>
        ))}
      </span>
    </h1>
  );
}

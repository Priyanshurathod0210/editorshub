"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { follower, reducedMotion, visibleLoop } from "../motion-utils";
import { CurveGlyph, GraphEditor } from "./graph-editor";
import { curveStore } from "./ease";

type NavLink = { href: string; label: string };

/**
 * Header: the editor's mark, the section links, and a small live drawing of
 * the site's easing curve that opens the graph editor from anywhere. On
 * phones the links fold into a full-screen menu.
 */
export function KfHeader({ name, home, links, email, availability }: { name: string; home: string; links: NavLink[]; email?: string | null; availability?: string }) {
  const [menu, setMenu] = useState(false);
  const [curve, setCurve] = useState(false);
  const pop = useRef<HTMLDivElement>(null);
  const curveBtn = useRef<HTMLButtonElement>(null);
  const menuBtn = useRef<HTMLButtonElement>(null);

  // Escape and outside clicks close whichever panel is open; focus returns to its button.
  useEffect(() => {
    if (!menu && !curve) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (curve) {
        setCurve(false);
        curveBtn.current?.focus();
      }
      if (menu) {
        setMenu(false);
        menuBtn.current?.focus();
      }
    };
    const onDown = (e: PointerEvent) => {
      if (curve && pop.current && !pop.current.contains(e.target as Node) && !curveBtn.current?.contains(e.target as Node)) setCurve(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [menu, curve]);

  useEffect(() => {
    document.documentElement.classList.toggle("kf-locked", menu);
    return () => document.documentElement.classList.remove("kf-locked");
  }, [menu]);

  // The menu sits beside the bar, not inside it: the bar's backdrop blur would
  // make it the containing block for a fixed child and shrink the menu to its height.
  return (
    <>
      <header className="kf-bar">
        <Link href={home} className="kf-mark" data-cursor="Home">
          <i aria-hidden="true" />
          <span>{name}</span>
        </Link>
        <nav className="kf-nav" aria-label="Sections">
          {links.map((l) => (
            <Link key={l.href} href={l.href}>
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="kf-bar-tools">
          <button
            ref={curveBtn}
            type="button"
            className="kf-curve-btn"
            aria-expanded={curve}
            aria-controls="kf-curve-pop"
            aria-label="Open the graph editor"
            onClick={() => setCurve((v) => !v)}
            data-cursor="Ease"
          >
            <CurveGlyph />
          </button>
          <button ref={menuBtn} type="button" className="kf-menu-btn" aria-expanded={menu} aria-controls="kf-menu" onClick={() => setMenu((v) => !v)}>
            {menu ? "Close" : "Menu"}
          </button>
        </div>
        <div ref={pop} id="kf-curve-pop" className="kf-curve-pop" hidden={!curve} role="dialog" aria-label="Graph editor">
          {curve && <GraphEditor idBase="kf-pop-ge" compact />}
        </div>
      </header>
      <div id="kf-menu" className={`kf-menu ${menu ? "is-open" : ""}`} hidden={!menu}>
        <nav aria-label="Menu">
          {links.map((l, i) => (
            <Link key={l.href} href={l.href} onClick={() => setMenu(false)} style={{ ["--i" as string]: i }}>
              <span>{String(i + 1).padStart(2, "0")}</span>
              {l.label}
            </Link>
          ))}
        </nav>
        {(email || availability) && (
          <p className="kf-menu-foot">
            {availability && <span>{availability}</span>}
            {email && <a href={`mailto:${email}`}>{email}</a>}
          </p>
        )}
      </div>
    </>
  );
}

/**
 * The cursor: an anchor-point crosshair that tracks the pointer exactly,
 * and a ring that follows on a spring and opens into a label over anything
 * marked data-cursor ("Open", "Play", "Drag"). Over the hero it also reads
 * out the pointer's position like a layer's transform. Desktop mice only;
 * touch screens and text fields keep the system cursor.
 */
export function KfCursor() {
  const dot = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLDivElement>(null);
  const label = useRef<HTMLSpanElement>(null);
  const coords = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    const root = dot.current!.closest<HTMLElement>(".tpl-kf");
    if (!root) return;
    const still = reducedMotion();
    const fx = follower(-100, 260),
      fy = follower(-100, 260),
      fs = follower(0, 200);
    let x = -100,
      y = -100,
      size = 0,
      shown = false,
      text = "",
      coordsOn = false,
      hasRing = false;
    let inField = false;

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      x = e.clientX;
      y = e.clientY;
      if (!shown) {
        shown = true;
        root.classList.add("kf-has-cursor");
        fx.jump(x);
        fy.jump(y);
      }
      const t = e.target as Element;
      inField = !!t.closest("input, textarea, select, iframe, video");
      const c = t.closest<HTMLElement>("[data-cursor]");
      const next = c?.dataset.cursor ?? "";
      hasRing = !!c && !inField;
      if (next !== text) {
        text = next;
        if (label.current) label.current.textContent = next;
      }
      coordsOn = !!t.closest("[data-kf-coords]") && !c?.dataset.cursor;
      dot.current!.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      if (coords.current && coordsOn) coords.current.textContent = `X ${String(Math.round(x)).padStart(4, "0")}  Y ${String(Math.round(y)).padStart(4, "0")}`;
      root.classList.toggle("kf-cursor-field", inField);
      root.classList.toggle("kf-cursor-coords", coordsOn);
    };
    const onLeave = () => {
      shown = false;
      root.classList.remove("kf-has-cursor");
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);

    let prev = performance.now();
    const stop = visibleLoop(root, (now) => {
      const dt = Math.min(0.05, (now - prev) / 1000);
      prev = now;
      fx.set(x);
      fy.set(y);
      fs.set(hasRing ? (text ? 1 : 0.55) : 0);
      const rx = still ? x : fx.step(dt),
        ry = still ? y : fy.step(dt);
      size = still ? (hasRing ? 1 : 0) : fs.step(dt);
      // The ring grows through the visitor's curve rather than linearly.
      const s = Math.max(0, size);
      ring.current!.style.transform = `translate3d(${rx}px, ${ry}px, 0) scale(${(0.18 + curveStore.ease(Math.min(1, s)) * 0.82).toFixed(3)})`;
      ring.current!.style.opacity = String(Math.min(1, s * 1.6).toFixed(2));
    });
    return () => {
      stop();
      window.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      root.classList.remove("kf-has-cursor", "kf-cursor-field", "kf-cursor-coords");
    };
  }, []);

  return (
    <div className="kf-cursor" aria-hidden="true">
      <div ref={ring} className="kf-cursor-ring">
        <span ref={label} />
      </div>
      <div ref={dot} className="kf-cursor-dot">
        <svg viewBox="0 0 22 22">
          <circle cx="11" cy="11" r="4" />
          <path d="M11 0v7M11 15v7M0 11h7M15 11h7" />
        </svg>
        <span ref={coords} className="kf-cursor-xy" />
      </div>
    </div>
  );
}

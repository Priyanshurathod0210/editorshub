"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { clamp, follower, reducedMotion } from "../motion-utils";

export type NavLink = { href: string; label: string; external?: boolean };

/**
 * The two floating pills: who you are on the left (or the way back, on a
 * case), the sections on the right. Phones get Contact and a Menu sheet.
 */
export function DdHeader({ name, role, avatar, home, back, links, contact }: { name: string; role: string; avatar: string | null; home: string; back?: { href: string; label: string }; links: NavLink[]; contact: NavLink | null }) {
  const [open, setOpen] = useState(false);
  const sheet = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", key);
    sheet.current?.querySelector<HTMLElement>("a")?.focus();
    return () => document.removeEventListener("keydown", key);
  }, [open]);

  const item = (l: NavLink, onClick?: () => void) =>
    l.external ? (
      <a key={l.href} href={l.href} target="_blank" rel="noreferrer" onClick={onClick}>
        {l.label}
      </a>
    ) : (
      <Link key={l.href} href={l.href} onClick={onClick}>
        {l.label}
      </Link>
    );

  return (
    <header className="dd-hd">
      <Link href={back?.href ?? home} className="dd-pill dd-me">
        <span className="dd-me-pic" aria-hidden="true">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {avatar ? <img src={avatar} alt="" /> : <span>{name.trim().charAt(0)}</span>}
        </span>
        <span className="dd-me-t">
          <strong>{name}</strong>
          <small>{back ? `← ${back.label}` : role}</small>
        </span>
      </Link>
      <nav className="dd-pill dd-nav" aria-label="Sections">
        {links.map((l) => item(l))}
      </nav>
      <div className="dd-pill dd-nav-s">
        {contact && item(contact)}
        <button type="button" aria-expanded={open} aria-controls="dd-menu" onClick={() => setOpen((o) => !o)}>
          {open ? "Close" : "Menu"}
        </button>
      </div>
      <div id="dd-menu" ref={sheet} className={`dd-menu${open ? " is-open" : ""}`} inert={!open}>
        {links.map((l) => item(l, () => setOpen(false)))}
      </div>
    </header>
  );
}

/**
 * The cursor: a small dark arrow exactly at the pointer and a red dot that
 * follows it on a spring. Only for mouse and trackpad; text fields keep the
 * normal caret.
 */
export function DdCursor() {
  const arrow = useRef<HTMLDivElement>(null);
  const dot = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!matchMedia("(pointer: fine)").matches) return;
    const root = document.documentElement;
    root.classList.add("dd-cursor-on");
    const still = reducedMotion();
    const fx = follower(-50, 260), fy = follower(-50, 260);
    let x = -50, y = -50, raf = 0, last = 0, on = false;
    const frame = (t: number) => {
      const dt = Math.min(0.05, (t - last) / 1000 || 0.016);
      last = t;
      fx.set(x);
      fy.set(y);
      const dx = still ? x : fx.step(dt), dy = still ? y : fy.step(dt);
      if (dot.current) dot.current.style.transform = `translate3d(${dx}px,${dy}px,0)`;
      raf = Math.abs(dx - x) + Math.abs(dy - y) > 0.2 ? requestAnimationFrame(frame) : 0;
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      x = e.clientX;
      y = e.clientY;
      if (!on) {
        on = true;
        fx.jump(x);
        fy.jump(y);
        root.classList.add("dd-cursor-in");
      }
      if (arrow.current) arrow.current.style.transform = `translate3d(${x}px,${y}px,0)`;
      const el = e.target as Element | null;
      const field = !!el?.closest("input, textarea, select, [contenteditable]");
      const hot = !field && !!el?.closest("a, button, [role=button], label, .dd-hot");
      arrow.current?.classList.toggle("is-hidden", field);
      dot.current?.classList.toggle("is-hidden", field);
      dot.current?.classList.toggle("is-hot", hot);
      if (!raf) {
        last = performance.now();
        raf = requestAnimationFrame(frame);
      }
    };
    const leave = () => {
      on = false;
      root.classList.remove("dd-cursor-in");
    };
    const press = (d: boolean) => () => dot.current?.classList.toggle("is-down", d);
    const down = press(true), up = press(false);
    window.addEventListener("pointermove", move, { passive: true });
    document.addEventListener("pointerleave", leave);
    window.addEventListener("pointerdown", down);
    window.addEventListener("pointerup", up);
    return () => {
      cancelAnimationFrame(raf);
      root.classList.remove("dd-cursor-on", "dd-cursor-in");
      window.removeEventListener("pointermove", move);
      document.removeEventListener("pointerleave", leave);
      window.removeEventListener("pointerdown", down);
      window.removeEventListener("pointerup", up);
    };
  }, []);
  return (
    <>
      <div ref={dot} className="dd-cur-dot" aria-hidden="true" />
      <div ref={arrow} className="dd-cur" aria-hidden="true">
        <svg viewBox="0 0 20 22" width="20" height="22">
          <path d="M2 1.5 18 11l-7.2 1.3L6.6 19z" />
        </svg>
      </div>
    </>
  );
}

/**
 * Wheel scrolling with a little weight: the page eases toward where the
 * wheel says it should be. Keyboard, scrollbar and touch stay native, and
 * reduced motion turns it off. Exposes the page's scroll target so the
 * stage and in-page links can glide to a place too.
 */
export function DdSmooth() {
  useEffect(() => {
    if (reducedMotion() || !matchMedia("(pointer: fine)").matches) return;
    let target = scrollY, y = scrollY, raf = 0, driving = false;
    const max = () => document.documentElement.scrollHeight - innerHeight;
    const frame = () => {
      y += (target - y) * 0.11;
      if (Math.abs(target - y) < 0.5) y = target;
      driving = true;
      scrollTo(0, y);
      raf = y === target ? 0 : requestAnimationFrame(frame);
      if (!raf) driving = false;
    };
    const go = (to: number) => {
      target = clamp(to, 0, max());
      if (!raf) {
        y = scrollY;
        raf = requestAnimationFrame(frame);
      }
    };
    const wheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.defaultPrevented) return;
      // Leave sideways gestures and anything that scrolls on its own alone.
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      for (let el = e.target as HTMLElement | null; el && el !== document.body; el = el.parentElement) {
        const o = getComputedStyle(el).overflowY;
        if ((o === "auto" || o === "scroll") && el.scrollHeight > el.clientHeight) return;
        if (el.matches("dialog, [data-dd-native]")) return;
      }
      e.preventDefault();
      const d = e.deltaMode === 1 ? e.deltaY * 32 : e.deltaMode === 2 ? e.deltaY * innerHeight : e.deltaY;
      go((raf ? target : scrollY) + d);
    };
    // Scrolling by any other means takes over from where the page is.
    const native = () => {
      if (!driving) target = y = scrollY;
    };
    (window as unknown as { __ddScrollTo?: (y: number) => void }).__ddScrollTo = go;
    window.addEventListener("wheel", wheel, { passive: false });
    window.addEventListener("scroll", native, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      delete (window as unknown as { __ddScrollTo?: unknown }).__ddScrollTo;
      window.removeEventListener("wheel", wheel);
      window.removeEventListener("scroll", native);
    };
  }, []);
  return null;
}

/** Glides to a page position: through the smooth scroller when it runs, natively otherwise. */
export function glideTo(y: number) {
  const s = (window as unknown as { __ddScrollTo?: (y: number) => void }).__ddScrollTo;
  if (s) s(y);
  else scrollTo({ top: y, behavior: reducedMotion() ? "auto" : "smooth" });
}

export type Summary = { name: string; line: string; stats: [string, string][]; links: NavLink[] };

/** Type "hire" anywhere (outside a text field) for a one-card summary of the editor. */
export function DdHire({ summary }: { summary: Summary }) {
  const dlg = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    let typed = "";
    const key = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || (e.target as Element)?.closest?.("input, textarea, select, [contenteditable]")) return;
      typed = (typed + e.key.toLowerCase()).slice(-4);
      if (typed === "hire" && !dlg.current?.open) {
        dlg.current?.showModal();
        typed = "";
      }
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, []);
  return (
    <dialog ref={dlg} className="dd-hire" aria-labelledby="dd-hire-h" onClick={(e) => e.target === dlg.current && dlg.current?.close()}>
      <div className="dd-hire-in">
        <button type="button" className="dd-x" aria-label="Close" onClick={() => dlg.current?.close()}>
          ×
        </button>
        <p className="dd-kick">Portfolio shortcut</p>
        <h2 id="dd-hire-h">{summary.name}</h2>
        <p className="dd-mu">{summary.line}</p>
        <dl className="dd-hire-stats">
          {summary.stats.map(([v, l]) => (
            <div key={l}>
              <dt>{v}</dt>
              <dd>{l}</dd>
            </div>
          ))}
        </dl>
        <p className="dd-hire-go">
          {summary.links.map((l, i) => (
            <a key={l.href} href={l.href} className={i === 0 ? "is-main" : ""} target={l.external ? "_blank" : undefined} rel={l.external ? "noreferrer" : undefined}>
              {l.label}
            </a>
          ))}
        </p>
      </div>
    </dialog>
  );
}

/** Copies a line (the email) and says so for a moment. */
export function DdCopy({ text, label = "Copy" }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (!done) return;
    const t = setTimeout(() => setDone(false), 1600);
    return () => clearTimeout(t);
  }, [done]);
  return (
    <button type="button" className="dd-copy" onClick={() => navigator.clipboard?.writeText(text).then(() => setDone(true), () => {})} aria-live="polite">
      {done ? "Copied" : label}
    </button>
  );
}

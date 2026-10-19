"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { DEFAULT_PRESET, PRESETS, bezier, quantize, timing } from "./ease";

type NavLink = { href: string; label: string };

/**
 * The header: one row on the grid. Name (columns 1 to 3; on the home page
 * it stays empty until the big name docks into it), location, availability
 * and the links. Phones get "Menu", a full-screen sheet revealed from the
 * top in 9 frames. The sheet is a sibling of the bar, not a child, so
 * nothing on the bar can ever clip it.
 */
export function KfHeader({ name, home, location, availability, links, email, socials }: { name: string; home: string; location: string | null; availability?: string; links: NavLink[]; email: string | null; socials: { label: string; url: string }[] }) {
  const [open, setOpen] = useState(false);
  const ground = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const sheet = useRef<HTMLDivElement>(null);

  // <html> can't inherit the palette set on .tpl-kf, so the ground is copied up: overscroll and the
  // canvas match the page, and a dark ground gets dark scrollbars. Every render, so a palette switch lands.
  useEffect(() => {
    const html = document.documentElement;
    const bg = getComputedStyle(ground.current!).backgroundColor;
    const [r, g, b] = (bg.match(/\d+/g) ?? []).map(Number);
    const was = { bg: html.style.backgroundColor, scheme: html.style.colorScheme };
    html.style.backgroundColor = bg;
    if (r + g + b < 384) html.style.colorScheme = "dark";
    return () => {
      html.style.backgroundColor = was.bg;
      html.style.colorScheme = was.scheme;
    };
  });

  useEffect(() => {
    if (!open) return;
    const html = document.documentElement;
    const was = html.style.overflow;
    html.style.overflow = "hidden";
    // The sheet covers the page, so the page leaves the tab order and the accessibility tree; the bar and its Close stay.
    const page = sheet.current!.parentElement!.querySelectorAll<HTMLElement>(":scope > main, :scope > footer");
    page.forEach((el) => (el.inert = true));
    sheet.current?.querySelector<HTMLElement>("a")?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        button.current?.focus();
      }
    };
    // The sheet and its button are phone only: turning the phone past the breakpoint hides both, so it closes too.
    const wide = matchMedia("(min-width: 640px)");
    const onWide = () => wide.matches && setOpen(false);
    document.addEventListener("keydown", onKey);
    wide.addEventListener("change", onWide);
    return () => {
      html.style.overflow = was;
      page.forEach((el) => (el.inert = false));
      document.removeEventListener("keydown", onKey);
      wide.removeEventListener("change", onWide);
    };
  }, [open]);

  return (
    <>
      <div ref={ground} className="kf-hd-bg" aria-hidden="true" />
      <header className="kf-hd kf-g">
        <Link href={home} className="kf-hd-name" aria-label={`${name}, home`}>
          <span className="kf-hd-name-t">{name}</span>
        </Link>
        {location && <span className="kf-hd-loc">{location}</span>}
        {availability && (
          <span className="kf-hd-av">
            <i className="kf-dot" aria-hidden="true" />
            {availability}
          </span>
        )}
        <nav className="kf-hd-nav" aria-label="Main">
          {links.map((l) => (
            <Link key={l.href} href={l.href}>
              {l.label}
            </Link>
          ))}
        </nav>
        <button ref={button} type="button" className="kf-hd-menu" aria-expanded={open} aria-controls="kf-menu" onClick={() => setOpen(!open)}>
          {open ? "Close" : "Menu"}
        </button>
      </header>
      <div ref={sheet} id="kf-menu" className="kf-menu" data-open={open} inert={!open} aria-label="Menu" role="dialog">
        <nav className="kf-menu-links" aria-label="Main">
          {links.map((l, i) => (
            <Link key={l.href} href={l.href} onClick={() => setOpen(false)} style={{ ["--i" as string]: i }}>
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="kf-menu-foot">
          {availability && (
            <span>
              <i className="kf-dot" aria-hidden="true" />
              {availability}
            </span>
          )}
          {email && <a href={`mailto:${email}`}>{email}</a>}
          {socials.map((s) => (
            <a key={s.url} href={s.url} target="_blank" rel="noreferrer">
              {s.label}
            </a>
          ))}
        </div>
      </div>
    </>
  );
}

const W = 152;

/** Where the 13 frames of a 12 frame move land under a preset: an animator's spacing chart. */
function ticks(key: string) {
  const p = PRESETS.find((x) => x.key === key) ?? DEFAULT_PRESET;
  const f = bezier(p.curve);
  return Array.from({ length: 13 }, (_, i) => f(p.twos ? quantize(i / 12, 12) : i / 12) * W);
}

/**
 * The footer's Timing control: the site's one curve drawn as a spacing
 * chart (ticks bunch where the motion slows). Clicking moves to the next
 * preset; the ticks re-space on the new curve and everything on the site
 * moves that way from then on, for the rest of the visit.
 */
export function KfTiming() {
  const p = useSyncExternalStore(timing.subscribe, timing.get, () => DEFAULT_PRESET);
  // A page that just mounted takes the curve chosen earlier in the visit.
  useEffect(() => timing.paint(), []);
  const xs = ticks(p.key);
  const next = () => {
    const i = PRESETS.findIndex((x) => x.key === p.key);
    timing.set(PRESETS[(i + 1) % PRESETS.length].key);
  };
  return (
    <button type="button" className="kf-timing" onClick={next} aria-label={`Timing: ${p.name}. Change how everything on this site moves.`}>
      <span className="kf-mu">Timing</span>
      <svg viewBox={`0 0 ${W + 16} 14`} width={W + 16} height="14" aria-hidden="true">
        <line x1="0.5" x2={W + 0.5} y1="7" y2="7" className="kf-timing-base" />
        {xs.map((x, i) => (
          <line key={i} x1="0.5" x2="0.5" y1={i === 0 || i === 12 ? 1 : 4} y2={i === 0 || i === 12 ? 13 : 10} style={{ transform: `translateX(${x.toFixed(2)}px)` }} />
        ))}
      </svg>
      <span className="kf-timing-name" aria-live="polite">
        {p.name}
      </span>
    </button>
  );
}

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { DepthIcon } from "@/components/icons/depth-icon";
import { Icon } from "@/components/icons/icon";
import { useGlass } from "@/components/glass/glass";
import { NAV, NAV_ITEMS, BAR_ITEMS, activeHref } from "@/components/dash/nav-data";
import { useLens } from "@/components/dash/lens";
import { openPalette } from "@/components/dash/command";

type Counts = { needs: number; unread: number };

/**
 * The current place, optimistically: a click moves the lens at once, before
 * the next screen has streamed in; the pathname takes over when it lands.
 */
function useActive() {
  const path = usePathname();
  const [pending, setPending] = useState<{ from: string; href: string } | null>(null);
  const fromPath = activeHref(path);
  const active = pending && pending.from === path ? pending.href : fromPath;
  return { active, go: (href: string) => setPending({ from: path, href }) };
}

/** Sidebar navigation (desktop): depth icons, counts, and a liquid glass lens on the current place. */
export function NavLinks({ counts }: { counts: Counts }) {
  const { active, go } = useActive();
  const nav = useRef<HTMLElement>(null);
  const lens = useRef<HTMLSpanElement>(null);
  useLens(nav, lens, active, "y");
  // Lit, not refracting: bending 13px type and an 18px icon through a 9px
  // bezel reads as a rendering glitch, not as glass. The liquid is in the motion.
  useGlass(lens, { refract: false });

  return (
    <nav ref={nav} className="dash-nav" aria-label="Dashboard">
      <span ref={lens} className="glass dash-lens" aria-hidden="true" />
      {NAV.map((g) => (
        <div key={g.group} className="dash-nav-group" role="group" aria-labelledby={`nav-${g.group}`}>
          <p className="dash-nav-label" id={`nav-${g.group}`}>
            {g.group}
          </p>
          {g.items.map((l) => {
            const on = l.href === active;
            const n = l.badge ? counts[l.badge] : 0;
            if (l.soon)
              return (
                <span key={l.href} data-lens={l.href} aria-disabled="true" className={`dash-link is-soon ${on ? "is-on" : ""}`}>
                  <DepthIcon name={l.icon} size={18} />
                  <span className="dash-link-t">{l.label}</span>
                  <span className="dash-soon">Soon</span>
                </span>
              );
            return (
              <Link key={l.href} href={l.href} data-lens={l.href} aria-current={on ? "page" : undefined} className={`dash-link ${on ? "is-on" : ""}`} onClick={() => go(l.href)}>
                <DepthIcon name={l.icon} size={18} />
                <span className="dash-link-t">{l.label}</span>
                {n > 0 && (
                  <span className={`dash-count ${l.badge === "needs" ? "is-rec" : ""}`} aria-label={l.badge === "needs" ? `${n} waiting on you` : `${n} unread`}>
                    {n}
                  </span>
                )}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}

/**
 * Phone tab bar: a floating capsule of liquid glass over the page, the four
 * places a thumb needs, and "More", which opens the command palette.
 */
export function TabBar({ counts }: { counts: Counts }) {
  const { active, go } = useActive();
  const nav = useRef<HTMLElement>(null);
  const lens = useRef<HTMLSpanElement>(null);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const target = paletteOpen ? "more" : BAR_ITEMS.includes(active) ? active : active ? "more" : null;
  useLens(nav, lens, target, "x");
  useGlass(nav, { radius: "pill", strength: 22, bezel: 18, blur: 3 });
  useGlass(lens, { refract: false });

  useEffect(() => {
    const on = (e: Event) => setPaletteOpen((e as CustomEvent<boolean>).detail);
    window.addEventListener("dailie:palette-state", on);
    return () => window.removeEventListener("dailie:palette-state", on);
  }, []);

  const items = NAV_ITEMS.filter((l) => BAR_ITEMS.includes(l.href));
  return (
    <>
      <span className="dash-bar-shade" aria-hidden="true" />
      <nav ref={nav} className="glass dash-bar" aria-label="Dashboard">
        <span ref={lens} className="glass dash-lens" aria-hidden="true" />
        {items.map((l) => {
          const on = l.href === active;
          const n = l.badge ? counts[l.badge] : 0;
          return (
            <Link key={l.href} href={l.href} data-lens={l.href} aria-current={on ? "page" : undefined} className={`dash-tab ${on ? "is-on" : ""}`} onClick={() => go(l.href)}>
              <span className="dash-tab-i">
                <Icon name={l.icon} size={21} weight={1.7} />
                {n > 0 && <i className={`dash-tab-dot ${l.badge === "needs" ? "is-rec" : ""}`} aria-label={`${n} new`} />}
              </span>
              <span className="dash-tab-t">{l.label}</span>
            </Link>
          );
        })}
        <button type="button" data-lens="more" className={`dash-tab ${target === "more" ? "is-on" : ""}`} onClick={() => openPalette()} aria-haspopup="dialog">
          <span className="dash-tab-i">
            <Icon name="command" size={21} weight={1.7} />
          </span>
          <span className="dash-tab-t">More</span>
        </button>
      </nav>
    </>
  );
}

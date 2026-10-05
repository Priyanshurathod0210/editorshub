"use client";

/**
 * Dashboard chrome: the glass sidebar shell, the floating top bar, and the
 * light that catches the rim of every card.
 *
 * The top bar is the one place content passes beneath glass while you work,
 * so it is the one that refracts (Chromium); the sidebar is lit glass only,
 * since nothing ever moves behind it.
 */
import Link from "next/link";
import { useEffect, type ReactNode } from "react";
import { Glass } from "@/components/glass/glass";
import { Icon } from "@/components/icons/icon";
import { SundownMark } from "@/components/wordmark";
import { getLight, shadeGlass } from "@/lib/motion/pointer";
import { openPalette, useShortcutLabel } from "./command";

export function SideGlass({ children }: { children: ReactNode }) {
  return (
    <Glass as="aside" className="dash-side" radius={22} refract={false}>
      {children}
    </Glass>
  );
}

export function TopBar({ site, published }: { site: string; published: boolean }) {
  const kbd = useShortcutLabel();
  const host = site.replace(/^https?:\/\//, "");
  return (
    <Glass as="header" className="dash-top" radius={18} bezel={16} strength={20} blur={1.4} saturate={1.7}>
      <Link href="/dashboard" className="dash-top-mark" aria-label="Dailies overview">
        <SundownMark size={24} />
      </Link>
      <button type="button" className="dash-search" onClick={() => openPalette()} aria-haspopup="dialog" aria-keyshortcuts="Meta+K Control+K /">
        <Icon name="search" size={16} />
        <span>Search or jump to…</span>
        <kbd>{kbd}</kbd>
      </button>
      <a href={site} target="_blank" rel="noreferrer" className={`dash-site ${published ? "is-live" : ""}`} title={published ? `Your site is live at ${host}` : "Your site is a draft: only you can see it"}>
        <i aria-hidden="true" />
        <span className="dash-site-state">{published ? "Live" : "Draft"}</span>
        <span className="dash-site-host">{host}</span>
        <Icon name="external" size={14} />
      </a>
    </Glass>
  );
}

/**
 * Shade the rim of every card inside `root` from the page light, the same
 * way glass is shaded: brightest on the side facing the cursor. Cards come
 * and go as screens stream in, so the set is kept in step with a mutation
 * observer. Reduced motion keeps the static key-light rim from the CSS.
 */
export function LitSurfaces({ root, selector }: { root: string; selector: string }) {
  useEffect(() => {
    const host = document.querySelector(root);
    if (!host || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const light = getLight();
    const regs = new Map<HTMLElement, () => void>();
    const sync = () => {
      const els = new Set(host.querySelectorAll<HTMLElement>(selector));
      for (const [el, off] of regs)
        if (!els.has(el)) {
          off();
          regs.delete(el);
        }
      for (const el of els) {
        if (regs.has(el)) continue;
        regs.set(
          el,
          light.add({
            el,
            shade(rect, lx, ly) {
              const s = shadeGlass(rect, lx, ly);
              el.style.setProperty("--la", `${s.angle.toFixed(1)}deg`);
              el.style.setProperty("--li", s.li.toFixed(3));
            },
          }),
        );
      }
    };
    // Debounced: a counter rolling up rewrites its text node every frame.
    let timer = 0;
    const mo = new MutationObserver(() => {
      clearTimeout(timer);
      timer = window.setTimeout(sync, 120);
    });
    // Start once the first load has streamed in and React has had a moment to
    // hydrate it: these are server-rendered nodes, and writing to their style
    // before React claims them would read to React as a hydration mismatch.
    let idle = 0;
    const begin = () => {
      const ric = window.requestIdleCallback ?? ((cb: () => void) => window.setTimeout(cb, 200));
      idle = ric(() => {
        sync();
        mo.observe(host, { childList: true, subtree: true });
      });
    };
    if (document.readyState === "complete") begin();
    else window.addEventListener("load", begin, { once: true });
    return () => {
      window.removeEventListener("load", begin);
      (window.cancelIdleCallback ?? clearTimeout)(idle);
      mo.disconnect();
      clearTimeout(timer);
      regs.forEach((off) => off());
    };
  }, [root, selector]);
  return null;
}

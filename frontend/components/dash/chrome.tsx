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
import { useEffect, useRef, type ReactNode } from "react";
import { Glass } from "@/components/glass/glass";
import { Icon } from "@/components/icons/icon";
import { SundownMark } from "@/components/wordmark";
import { getLight, shadeGlass } from "@/lib/motion/pointer";
import { range } from "@/lib/motion/math";
import { ticker } from "@/lib/motion/ticker";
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
  const title = usePageTitle();
  return (
    <Glass as="header" className="dash-top" radius={18} bezel={16} strength={20} blur={1.4} saturate={1.7}>
      <Link href="/dashboard" className="dash-top-mark" aria-label="Dailie overview">
        <SundownMark size={24} />
      </Link>
      <button type="button" className="dash-search" onClick={() => openPalette()} aria-haspopup="dialog" aria-keyshortcuts="Meta+K Control+K /">
        <Icon name="search" size={16} />
        <span>Search or jump to…</span>
        <kbd>{kbd}</kbd>
      </button>
      <span ref={title} className="dash-top-title" aria-hidden="true" />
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
 * The page title, handed to the top bar as it scrolls away: once the
 * screen's h1 ([data-page-title]) passes under the bar, a small copy fades
 * and rises into the bar's middle, in step with the scroll (not on a timer),
 * so you always know where you are on a long screen. The bar lives in the
 * layout and outlasts every screen, so it watches <main> for the next title.
 */
function usePageTitle() {
  const slot = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = slot.current;
    const main = document.getElementById("main");
    const bar = el?.closest<HTMLElement>(".dash-top");
    if (!el || !main || !bar) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let h1: HTMLElement | null = null;
    let next = 0;
    let shown = -1;

    const find = () => {
      const t = main.querySelector<HTMLElement>("[data-page-title]");
      if (t !== h1) h1 = t;
      const text = h1?.textContent?.trim() ?? "";
      if (el.textContent !== text) el.textContent = text;
    };
    const read = () => {
      if (!h1 || !h1.isConnected) find();
      if (!h1) {
        next = 0;
        return;
      }
      const edge = bar.getBoundingClientRect().bottom;
      const p = range(h1.getBoundingClientRect().bottom, edge + 28, edge - 6);
      next = reduced ? (p > 0.5 ? 1 : 0) : p;
    };
    const write = () => {
      if (Math.abs(next - shown) < 0.002) return;
      shown = next;
      el.style.opacity = next.toFixed(3);
      bar.style.setProperty("--tp", next.toFixed(3));
      el.style.transform = `translateY(${((1 - next) * 8).toFixed(2)}px)`;
    };
    const update = () => {
      ticker.once(read, "read");
      ticker.once(write, "write");
    };
    const mo = new MutationObserver(() => {
      find();
      update();
    });
    find();
    update();
    mo.observe(main, { childList: true, subtree: true, characterData: true });
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      mo.disconnect();
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);
  return slot;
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

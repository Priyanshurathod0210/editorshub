"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect, useRef } from "react";
import { follower, reducedMotion } from "@/templates/motion-utils";

const GROUPS = [
  {
    label: "Desk",
    links: [
      { href: "/dashboard", label: "Overview", badge: "needs" },
      { href: "/dashboard/clients", label: "Clients" },
      { href: "/dashboard/invoices", label: "Invoices" },
      { href: "/dashboard/messages", label: "Messages", badge: "unread" },
    ],
  },
  {
    label: "Site",
    links: [
      { href: "/dashboard/site", label: "Site" },
      { href: "/dashboard/work", label: "Work" },
      { href: "/dashboard/shop", label: "Shop" },
    ],
  },
  { label: "Account", links: [{ href: "/dashboard/settings", label: "Settings" }] },
] as const;

// Deeper screens that belong to a nav item without sharing its path prefix.
const ALIASES: [string, string][] = [
  ["/dashboard/engagements", "/dashboard/clients"],
  ["/dashboard/deliverables", "/dashboard/clients"],
];

function activeHref(path: string) {
  for (const [prefix, href] of ALIASES) if (path.startsWith(prefix)) return href;
  const all = GROUPS.flatMap((g) => g.links.map((l) => l.href as string));
  return all.filter((h) => (h === "/dashboard" ? path === h : path.startsWith(h))).sort((a, b) => b.length - a.length)[0] ?? "";
}

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/**
 * Sidebar navigation. The sun-coloured playhead glides to the active item on
 * a critically damped spring (vertical in the sidebar, horizontal on phones),
 * so moving between screens reads as moving along one timeline.
 */
export function NavLinks({ counts }: { counts: { needs: number; unread: number } }) {
  const path = usePathname();
  const active = activeHref(path);
  const nav = useRef<HTMLElement>(null);
  const head = useRef<HTMLSpanElement>(null);
  const springs = useRef<{ x: ReturnType<typeof follower>; y: ReturnType<typeof follower>; w: ReturnType<typeof follower>; h: ReturnType<typeof follower> } | null>(null);
  const raf = useRef(0);

  useIsoLayoutEffect(() => {
    const n = nav.current, ph = head.current;
    if (!n || !ph) return;
    const target = n.querySelector<HTMLElement>(`[data-href="${active}"]`);
    if (!target) {
      ph.style.opacity = "0";
      return;
    }
    const nr = n.getBoundingClientRect(), r = target.getBoundingClientRect();
    const t = { x: r.left - nr.left + n.scrollLeft, y: r.top - nr.top + n.scrollTop, w: r.width, h: r.height };
    const apply = (v: typeof t) => {
      ph.style.setProperty("--x", `${v.x}px`);
      ph.style.setProperty("--y", `${v.y}px`);
      ph.style.setProperty("--w", `${v.w}px`);
      ph.style.setProperty("--h", `${v.h}px`);
    };
    ph.style.opacity = "1";
    if (!springs.current || reducedMotion()) {
      springs.current = { x: follower(t.x, 220), y: follower(t.y, 220), w: follower(t.w, 220), h: follower(t.h, 220) };
      apply(t);
      return;
    }
    const s = springs.current;
    s.x.set(t.x); s.y.set(t.y); s.w.set(t.w); s.h.set(t.h);
    let last = performance.now();
    cancelAnimationFrame(raf.current);
    const tick = (ts: number) => {
      const dt = Math.min(0.05, (ts - last) / 1000);
      last = ts;
      const v = { x: s.x.step(dt), y: s.y.step(dt), w: s.w.step(dt), h: s.h.step(dt) };
      apply(v);
      const settled = Math.abs(v.y - t.y) < 0.3 && Math.abs(v.x - t.x) < 0.3 && Math.abs(v.w - t.w) < 0.3;
      if (settled) apply(t);
      else raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    if (window.matchMedia("(max-width: 767px)").matches) target.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" });
  }, [active]);

  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  let i = 0;
  return (
    <nav ref={nav} className="dash-nav" aria-label="Dashboard">
      <span ref={head} className="dash-playhead" aria-hidden="true" />
      {GROUPS.map((g) => (
        <div key={g.label} className="dash-nav-group">
          <p className="dash-nav-label">{g.label}</p>
          {g.links.map((l) => {
            i++;
            const on = l.href === active;
            const badge = "badge" in l ? counts[l.badge] : 0;
            return (
              <Link key={l.href} href={l.href} data-href={l.href} aria-current={on ? "page" : undefined} className={`dash-link ${on ? "is-on" : ""}`}>
                <span className="dash-link-n">{String(i).padStart(2, "0")}</span>
                <span className="dash-link-t">{l.label}</span>
                {badge > 0 && <span className="dash-link-badge">{badge}</span>}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}

"use client";

import Link from "next/link";
import { useRef, useState, type ReactNode } from "react";
import { useLens } from "@/components/dash/lens";

export type Segment = { href: string; label: ReactNode; count?: number; title?: string };

/**
 * A row of mutually exclusive views (filters, versions) as links, with the
 * same lens of light as the sidebar sliding to the current one. Links keep the
 * state in the URL, so the server renders the right view and Back works; the
 * lens moves on click, before the next screen has streamed in.
 */
export function Segmented({ items, active, label }: { items: Segment[]; active: string; label: string }) {
  const nav = useRef<HTMLElement>(null);
  const lens = useRef<HTMLSpanElement>(null);
  const [pending, setPending] = useState<{ from: string; href: string } | null>(null);
  const current = pending && pending.from === active ? pending.href : active;
  useLens(nav, lens, current, "x");

  return (
    <nav ref={nav} className="seg" aria-label={label}>
      <span ref={lens} className="seg-lens" aria-hidden="true" />
      {items.map((s) => {
        const on = s.href === current;
        return (
          <Link key={s.href} href={s.href} data-lens={s.href} title={s.title} aria-current={on ? "page" : undefined} className={`seg-item ${on ? "is-on" : ""}`} scroll={false} onClick={() => setPending({ from: active, href: s.href })}>
            {s.label}
            {s.count !== undefined && <span className="seg-n tabular">{s.count}</span>}
          </Link>
        );
      })}
    </nav>
  );
}

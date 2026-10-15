"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LEGAL_PAGES } from "@/lib/legal";

/** The policies as an index beside the page; the one you're reading is marked. */
export function LegalNav() {
  const path = usePathname();
  return (
    <nav className="lg-nav" aria-label="Policies">
      <p className="lg-nav-h">Policies</p>
      <ol>
        {LEGAL_PAGES.map((p, i) => (
          <li key={p.href}>
            <Link href={p.href} aria-current={path === p.href ? "page" : undefined}>
              <span className="lg-nav-n tabular" aria-hidden="true">
                {String(i + 1).padStart(2, "0")}
              </span>
              {p.label}
            </Link>
          </li>
        ))}
      </ol>
    </nav>
  );
}

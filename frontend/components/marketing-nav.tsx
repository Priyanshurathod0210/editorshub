"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Wordmark } from "@/components/wordmark";

/**
 * Marketing top bar. Transparent over the hero; once the page moves it
 * tightens into a night glass bar so it reads over light and dark sections.
 */
export function MarketingNav({ tone = "light" }: { tone?: "light" | "dark" }) {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 24);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  return (
    <header className={`mk-nav mk-nav-${tone} ${scrolled ? "is-scrolled" : ""}`}>
      <div className="mk-nav-in">
        <Link href="/" aria-label="Dailies home" className="mk-nav-brand">
          <Wordmark markClassName="text-sun" />
        </Link>
        <nav className="mk-nav-links">
          <Link href="/#delivery">Client delivery</Link>
          <Link href="/#templates">Templates</Link>
          <Link href="/pricing">Pricing</Link>
        </nav>
        <div className="mk-nav-cta">
          <Link href="/login" className="mk-nav-signin">
            Sign in
          </Link>
          <Link href="/signup" className="btn btn-primary btn-sm mk-nav-start">
            Get started
          </Link>
        </div>
      </div>
    </header>
  );
}

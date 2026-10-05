"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { Wordmark } from "@/components/wordmark";
import { Glass } from "@/components/glass/glass";
import { getScroll } from "@/lib/motion/scroll";

/**
 * Marketing top bar: a floating capsule of liquid glass. It refracts whatever
 * scrolls beneath it, steps aside while you read downwards and comes straight
 * back the moment you scroll up (direction from the scroll engine, with a
 * little hysteresis so a trackpad's jitter doesn't flicker it).
 */
export function MarketingNav() {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let hidden = false;
    let anchor = 0;
    return getScroll().on((s) => {
      el.toggleAttribute("data-scrolled", s.y > 24);
      if (s.direction === 1) {
        if (s.y - anchor > 140 && s.y > 480 && !hidden) {
          hidden = true;
          el.setAttribute("data-hidden", "");
        }
      } else {
        anchor = s.y;
        if (hidden) {
          hidden = false;
          el.removeAttribute("data-hidden");
        }
      }
      if (s.direction === -1 || s.y < anchor) anchor = s.y;
    });
  }, []);
  return (
    <header ref={ref} className="mk-nav">
      <Glass as="nav" className="mk-nav-in" radius="pill" strength={18} bezel={14} aria-label="Main">
        <Link href="/" aria-label="Dailies home" className="mk-nav-brand" data-cursor="snap">
          <Wordmark />
        </Link>
        <span className="mk-nav-links">
          <Link href="/#delivery" data-cursor="snap">
            Delivery
          </Link>
          <Link href="/#templates" data-cursor="snap">
            Templates
          </Link>
          <Link href="/pricing" data-cursor="snap">
            Pricing
          </Link>
        </span>
        <span className="mk-nav-cta">
          <Link href="/login" className="mk-nav-signin" data-cursor="snap">
            Sign in
          </Link>
          <Link href="/signup" className="btn btn-primary btn-sm" data-cursor="snap">
            Get started
          </Link>
        </span>
      </Glass>
    </header>
  );
}

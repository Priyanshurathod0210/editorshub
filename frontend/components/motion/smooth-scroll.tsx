"use client";

import { useEffect } from "react";
import { getScroll } from "@/lib/motion/scroll";

/**
 * Turns on inertial wheel scrolling for the page it is mounted on (the
 * marketing pages) and off again when you navigate away. Touch, keyboard and
 * reduced-motion users keep native scrolling; see lib/motion/scroll.ts.
 */
export function SmoothScroll({ lambda }: { lambda?: number }) {
  useEffect(() => {
    const scroll = getScroll();
    scroll.enableSmooth(lambda ? { lambda } : {});
    return () => scroll.disableSmooth();
  }, [lambda]);
  return null;
}

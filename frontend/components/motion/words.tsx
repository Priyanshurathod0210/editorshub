"use client";

/**
 * Text that lights up (or rises) word by word as it is scrolled through.
 * The sentence is read once by assistive tech (a visually hidden copy); the
 * animated words are aria-hidden. Progress comes from a scroll scene and is
 * written to --p; CSS in globals.css (.words) does the rest.
 */
import { useRef, type CSSProperties, type ElementType } from "react";
import { useProgressVar, useReducedMotion } from "./hooks";
import type { Edge } from "@/lib/motion/scenes";

type Props = {
  text: string;
  as?: ElementType;
  className?: string;
  /** "light": grey to white. "rise": each word slides up out of a mask. */
  variant?: "light" | "rise";
  /** How many words are in transition at once. */
  spread?: number;
  start?: Edge;
  end?: Edge;
};

export function Words({ text, as: Tag = "p", className = "", variant = "light", spread = 6, start = { el: 0, vp: 0.85 }, end = { el: 1, vp: 0.45 } }: Props) {
  const ref = useRef<HTMLElement>(null);
  const reduced = useReducedMotion();
  useProgressVar(ref, { start, end, disabled: reduced });
  const words = text.split(/\s+/).filter(Boolean);
  const style = { "--n": words.length, "--spread": spread, ...(reduced ? { "--p": 1 } : {}) } as CSSProperties;
  return (
    <Tag ref={ref} className={`words words-${variant} ${className}`} style={style}>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {words.map((w, i) => (
          <span key={i}>
            <span className="w" style={{ "--i": i } as CSSProperties}>
              {variant === "rise" ? <span>{w}</span> : w}
            </span>
            {i < words.length - 1 ? " " : null}
          </span>
        ))}
      </span>
    </Tag>
  );
}

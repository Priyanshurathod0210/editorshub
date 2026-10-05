"use client";

/**
 * Icons with real-time depth.
 *
 * Each icon is built like a physical badge: a soft contact shadow on the
 * surface, an extruded body (a stack of masked layers that read as the glyph's
 * thickness), a lit face, and a specular glint, optionally on a glass plate.
 * The page light (the cursor, see lib/motion/pointer) shades every icon from
 * the same direction, every frame it moves: faces tilt toward it, the glint
 * slides to the side facing it, shadows fall away from it, and the extrusion
 * shows on the far side. Nothing here is a canned animation; it is shading.
 *
 * Under prefers-reduced-motion the icon keeps its static key-light shading.
 */
import { useEffect, useRef, type CSSProperties } from "react";
import { getLight, shadeIcon } from "@/lib/motion/pointer";
import { glyphMask, type GlyphName } from "./glyphs";

type Props = {
  name: GlyphName;
  size?: number;
  /** Extrusion depth in px. Defaults to ~14% of the size. */
  depth?: number;
  /** Sit the glyph on a glass plate (feature icons). */
  plate?: boolean;
  /** Tint of the face: neutral (default), or the record red. */
  tone?: "neutral" | "rec";
  weight?: number;
  className?: string;
  label?: string;
};

const LAYERS = [0.25, 0.5, 0.75];

export function DepthIcon({ name, size = 20, depth, plate = false, tone = "neutral", weight, className = "", label }: Props) {
  const ref = useRef<HTMLSpanElement>(null);
  const d = depth ?? Math.max(1.5, size * (plate ? 0.1 : 0.14));

  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let last = "";
    return getLight().add({
      el,
      shade(rect, lx, ly) {
        const s = shadeIcon(rect.left + rect.width / 2, rect.top + rect.height / 2, lx, ly, d, plate ? 420 : 340, plate ? 16 : 24);
        const key = `${s.rx.toFixed(1)}|${s.ry.toFixed(1)}|${s.hx.toFixed(0)}|${s.hy.toFixed(0)}`;
        if (key === last) return;
        last = key;
        const st = el.style;
        st.setProperty("--rx", `${s.rx.toFixed(2)}deg`);
        st.setProperty("--ry", `${s.ry.toFixed(2)}deg`);
        st.setProperty("--hx", `${s.hx.toFixed(1)}%`);
        st.setProperty("--hy", `${s.hy.toFixed(1)}%`);
        st.setProperty("--sx", `${s.sx.toFixed(2)}px`);
        st.setProperty("--sy", `${s.sy.toFixed(2)}px`);
        // Unit vector toward the light, used to fan the extrusion away from it.
        const len = Math.hypot(s.sx, s.sy - d * 0.35) || 1;
        st.setProperty("--ex", ((s.sx / len) * d).toFixed(2));
        st.setProperty("--ey", (((s.sy - d * 0.35) / len) * d).toFixed(2));
        st.setProperty("--li", s.li.toFixed(3));
      },
    });
  }, [d, plate]);

  const style = {
    "--s": `${size}px`,
    "--d": d,
    "--m": glyphMask(name, weight ?? (size < 22 ? 1.9 : 1.7)),
  } as CSSProperties;

  return (
    <span ref={ref} className={`dicon ${plate ? "dicon-plate" : ""} dicon-${tone} ${className}`} style={style} role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <span className="dicon-tilt">
        {plate && <span className="dicon-base" />}
        <span className="dicon-shadow" />
        {LAYERS.map((z) => (
          <span key={z} className="dicon-ext" style={{ "--z": z } as CSSProperties} />
        ))}
        <span className="dicon-face" />
        <span className="dicon-glint" />
      </span>
    </span>
  );
}

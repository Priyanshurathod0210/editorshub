"use client";

import { useState, type CSSProperties } from "react";
import { Icon } from "@/components/icons/icon";
import type { Palette, TemplateMeta } from "@/templates/registry";

/**
 * The three templates as tiles. Each tile draws a small, true-to-template
 * sketch of its layout (Timecode's tracks and playhead, Contact Sheet's
 * strip and grease pencil, Broadcast's split-flap type and signal bars) in
 * the palette currently picked on that tile, so changing a palette re-inks
 * the sketch. Field names are the form's own: template_key, palette_<key>,
 * display_<key>.
 */
export function TemplatePicker({ templates, current, theme }: { templates: TemplateMeta[]; current: string; theme: { palette?: string; display?: string } }) {
  const [pal, setPal] = useState<Record<string, string>>(() =>
    Object.fromEntries(templates.map((t) => [t.key, (t.key === current && t.palettes.find((p) => p.key === theme.palette)?.key) || t.palettes[0].key])),
  );

  return (
    <div className="st-tpls">
      {templates.map((t) => {
        const active = current === t.key;
        const p = t.palettes.find((x) => x.key === pal[t.key]) ?? t.palettes[0];
        return (
          <div key={t.key} className="st-tpl">
            <label className="st-tpl-main">
              <input type="radio" name="template_key" value={t.key} defaultChecked={active} className="sr-only" />
              <span className="st-prev">
                <Sketch template={t.key} p={p} />
              </span>
              <span className="st-tpl-h">
                <span className="st-tpl-name">{t.name}</span>
                <span className="flex items-center gap-2">
                  {active && <span className="badge">Current</span>}
                  <span className="st-tpl-pick" aria-hidden="true">
                    <Icon name="check" size={12} weight={3} />
                  </span>
                </span>
              </span>
              <span className="st-tpl-tag block">{t.tagline}</span>
              <span className="st-tpl-desc block">{t.description}</span>
            </label>
            <div className="st-tpl-opts">
              <fieldset>
                <legend>Palette</legend>
                <div className="st-chips">
                  {t.palettes.map((x, i) => (
                    <label key={x.key} className="st-chip">
                      <input
                        type="radio"
                        name={`palette_${t.key}`}
                        value={x.key}
                        defaultChecked={active ? theme.palette === x.key || (!theme.palette && i === 0) : i === 0}
                        onChange={() => setPal((s) => ({ ...s, [t.key]: x.key }))}
                        className="sr-only"
                      />
                      <span className="st-sw" style={{ "--bg": x.bg, "--fg": x.fg, "--ac": x.accent } as CSSProperties} aria-hidden="true" />
                      {x.name}
                    </label>
                  ))}
                </div>
              </fieldset>
              <fieldset>
                <legend>Display type</legend>
                <div className="st-chips">
                  {t.displays.map((d, i) => (
                    <label key={d.key} className="st-chip is-text">
                      <input type="radio" name={`display_${t.key}`} value={d.key} defaultChecked={active ? theme.display === d.key || (!theme.display && i === 0) : i === 0} className="sr-only" />
                      {d.name}
                    </label>
                  ))}
                </div>
              </fieldset>
              <a href={`/preview/${t.key}`} target="_blank" rel="noreferrer" className="st-tpl-link">
                Preview with your content <Icon name="external" size={12} />
              </a>
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** A 240×150 sketch of each template's signature layout, inked in palette `p`. */
function Sketch({ template, p }: { template: string; p: Palette }) {
  const svg = { viewBox: "0 0 240 150", preserveAspectRatio: "xMidYMid slice", "aria-hidden": true as const };
  if (template === "contact-sheet") {
    return (
      <svg {...svg}>
        <rect width="240" height="150" fill={p.bg} />
        <rect x="14" y="14" width="64" height="7" rx="1" fill={p.fg} />
        <rect x="170" y="15" width="56" height="4" rx="1" fill={p.muted} opacity="0.7" />
        <rect x="0" y="36" width="240" height="58" fill={p.fg} />
        {Array.from({ length: 20 }, (_, i) => (
          <g key={i} fill={p.bg} opacity="0.85">
            <rect x={6 + i * 12} y="39" width="5" height="4" rx="1" />
            <rect x={6 + i * 12} y="87" width="5" height="4" rx="1" />
          </g>
        ))}
        {[0, 1, 2, 3].map((i) => (
          <rect key={i} x={8 + i * 58} y="47" width="52" height="36" fill={p.muted} opacity={0.35 + (i % 2) * 0.2} />
        ))}
        <ellipse cx="92" cy="65" rx="34" ry="24" fill="none" stroke={p.accent} strokeWidth="2.2" transform="rotate(-6 92 65)" />
        <path d="M188 52l22 26M210 52l-22 26" stroke={p.accent} strokeWidth="2.2" strokeLinecap="round" />
        <rect x="14" y="106" width="96" height="5" rx="1" fill={p.fg} opacity="0.85" />
        <rect x="14" y="116" width="140" height="3" rx="1" fill={p.muted} />
        <rect x="14" y="123" width="120" height="3" rx="1" fill={p.muted} />
        <rect x="170" y="106" width="56" height="30" fill="none" stroke={p.line} />
      </svg>
    );
  }
  if (template === "broadcast") {
    const tile = (x: number, y: number, w: number, h: number) => (
      <g key={`${x}-${y}`}>
        <rect x={x} y={y} width={w} height={h} rx="1.5" fill={p.fg} />
        <rect x={x} y={y + h / 2 - 0.5} width={w} height="1" fill={p.bg} />
      </g>
    );
    return (
      <svg {...svg}>
        <rect width="240" height="150" fill={p.bg} />
        <rect x="14" y="12" width="26" height="5" fill={p.fg} />
        <circle cx="222" cy="14.5" r="3.5" fill={p.accent} />
        {[0, 1, 2, 3, 4, 5].map((i) => tile(14 + i * 24, 30, 21, 30))}
        {[0, 1, 2, 3].map((i) => tile(14 + i * 24, 64, 21, 30))}
        {[10, 22, 15, 30, 18, 26, 12, 34, 20].map((h, i) => (
          <rect key={i} x={124 + i * 11} y={94 - h} width="7" height={h} fill={p.accent} />
        ))}
        {[0, 1, 2].map((i) => (
          <g key={i}>
            <rect x="14" y={108 + i * 12} width="10" height="4" fill={p.muted} />
            <rect x="30" y={108 + i * 12} width={150 - i * 26} height="4" fill={p.fg} opacity="0.85" />
            <rect x="0" y={117 + i * 12} width="240" height="1" fill={p.line} opacity="0.35" />
          </g>
        ))}
      </svg>
    );
  }
  return (
    <svg {...svg}>
      <rect width="240" height="150" fill={p.bg} />
      <circle cx="16" cy="15" r="3" fill={p.accent} />
      <rect x="24" y="13" width="36" height="4" rx="1" fill={p.fg} opacity="0.85" />
      <rect x="186" y="13" width="40" height="4" rx="1" fill={p.muted} />
      <rect x="14" y="32" width="150" height="13" rx="1" fill={p.fg} />
      <rect x="14" y="49" width="104" height="13" rx="1" fill={p.fg} />
      <rect x="14" y="70" width="78" height="3" rx="1" fill={p.muted} />
      <rect x="0" y="92" width="240" height="1" fill={p.line} />
      {Array.from({ length: 21 }, (_, i) => (
        <rect key={i} x={6 + i * 11.4} y="88" width="1" height={i % 4 === 0 ? 4 : 2} fill={p.muted} />
      ))}
      <rect x="14" y="101" width="58" height="13" rx="2" fill={p.accent} />
      <rect x="76" y="101" width="40" height="13" rx="2" fill={p.line} />
      <rect x="120" y="101" width="92" height="13" rx="2" fill={p.line} />
      <rect x="30" y="118" width="78" height="13" rx="2" fill={p.line} />
      <rect x="112" y="118" width="52" height="13" rx="2" fill={p.accent} opacity="0.55" />
      <rect x="95" y="82" width="1.6" height="58" fill={p.accent} />
      <path d="M91.8 80h8l-4 5z" fill={p.accent} />
      <rect x="174" y="136" width="52" height="4" rx="1" fill={p.muted} />
    </svg>
  );
}

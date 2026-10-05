"use client";

import { useState, type CSSProperties } from "react";
import { Icon } from "@/components/icons/icon";
import type { TemplateMeta } from "@/templates/registry";
import { TemplateSketch } from "@/components/template-sketch";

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
                <TemplateSketch template={t.key} p={p} />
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

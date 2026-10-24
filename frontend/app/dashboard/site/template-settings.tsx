"use client";

import { useEffect, useId, useMemo, useState } from "react";
import { ActionForm, Submit } from "@/components/action-form";
import { FileUpload } from "@/components/file-upload";
import { Icon } from "@/components/icons/icon";
import { contrast, defaults, type Field, type Group, type Item, type ItemField, type Scalar, type Settings, type Value } from "@/templates/settings";
import type { Palette } from "@/templates/registry";
import { saveTemplateSettings } from "./actions";

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/**
 * The chosen template's own editor: its panels on the left (Header, Hero,
 * Contact...), the panel's fields on the right, one Save for all of them.
 * Drawn entirely from the template's settings schema, so a new template
 * gets its editor by declaring what it needs.
 */
export function TemplateSettings({ templateKey, name, groups, saved, palette }: { templateKey: string; name: string; groups: Group[]; saved: Settings; palette: Palette }) {
  const [values, setValues] = useState<Settings>(saved);
  const [open, setOpen] = useState(groups[0]?.key ?? "");
  const base = useMemo(() => defaults(groups), [groups]);
  const dirty = !same(values, saved);
  const group = groups.find((g) => g.key === open) ?? groups[0];
  const set = (k: string, v: Value) => setValues((s) => ({ ...s, [k]: v }));

  // Leaving with unsaved changes asks first.
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const changed = (g: Group) => g.fields.some((f) => !same(values[f.key], base[f.key]));

  return (
    <ActionForm action={saveTemplateSettings} className="st-ts">
      <input type="hidden" name="template_key" value={templateKey} />
      <input type="hidden" name="settings" value={JSON.stringify(values)} />
      <div className="st-ts-grid">
        <div className="st-ts-nav" role="tablist" aria-label={`${name} settings`} aria-orientation="vertical">
          {groups.map((g) => (
            <button
              key={g.key}
              type="button"
              role="tab"
              id={`st-tab-${g.key}`}
              aria-selected={g.key === group.key}
              aria-controls="st-ts-panel"
              className="st-ts-tab"
              onClick={() => setOpen(g.key)}
            >
              <span>{g.title}</span>
              {changed(g) && <i className="st-ts-dot" title="Changed from the template's default" />}
            </button>
          ))}
        </div>
        <div className="st-ts-panel" id="st-ts-panel" role="tabpanel" aria-labelledby={`st-tab-${group.key}`}>
          <div className="st-ts-head">
            <h3>{group.title}</h3>
            {changed(group) && (
              <button type="button" className="qbtn" onClick={() => setValues((s) => ({ ...s, ...Object.fromEntries(group.fields.map((f) => [f.key, base[f.key]])) }))}>
                Reset this panel
              </button>
            )}
          </div>
          {group.hint && <p className="hint st-ts-hint">{group.hint}</p>}
          <div className="st-ts-fields">
            {group.fields.map((f) => (
              <FieldEditor key={f.key} f={f} value={values[f.key]} onChange={(v) => set(f.key, v)} palette={palette} all={values} />
            ))}
          </div>
        </div>
      </div>
      <div className="st-ts-bar">
        <span className={`st-ts-state ${dirty ? "is-dirty" : ""}`}>{dirty ? "Unsaved changes" : "All changes saved"}</span>
        <a href={`/preview/${templateKey}`} target="_blank" rel="noreferrer" className="btn btn-secondary">
          Preview <Icon name="external" size={14} />
        </a>
        <Submit>Save {name}</Submit>
      </div>
    </ActionForm>
  );
}

function FieldEditor({ f, value, onChange, palette, all }: { f: Field; value: Value; onChange: (v: Value) => void; palette: Palette; all: Settings }) {
  if (f.kind === "list") return <ListEditor f={f} value={Array.isArray(value) ? (value as Item[]) : []} onChange={onChange} palette={palette} />;
  return <ScalarEditor f={f} value={value as Scalar} onChange={onChange} palette={palette} all={all} />;
}

function ScalarEditor({ f, value, onChange, palette, all }: { f: ItemField; value: Scalar; onChange: (v: Scalar) => void; palette: Palette; all?: Settings }) {
  const id = useId();
  switch (f.kind) {
    case "toggle":
      return (
        <label className="toggle st-ts-toggle">
          <input type="checkbox" className="switch" checked={value === true} onChange={(e) => onChange(e.target.checked)} />
          <span className="toggle-t">
            {f.label}
            {f.hint && <small>{f.hint}</small>}
          </span>
        </label>
      );
    case "text": {
      const v = typeof value === "string" ? value : "";
      const n = [...v].length;
      const props = { id, value: v, maxLength: f.max, placeholder: f.placeholder, className: "input", onChange: (e: { target: { value: string } }) => onChange([...e.target.value].slice(0, f.max).join("")) };
      return (
        <div>
          <div className="st-ts-lh">
            <label className="label" htmlFor={id}>
              {f.label}
            </label>
            <span className={`st-ts-count tabular ${n >= f.max ? "is-full" : ""}`}>
              {n} / {f.max}
            </span>
          </div>
          {f.lines && f.lines > 1 ? <textarea {...props} rows={f.lines} /> : <input {...props} />}
          {(f.hint || (f.default && v !== f.default)) && (
            <p className="hint">
              {f.hint}
              {f.hint && f.default && v !== f.default && " "}
              {f.default && v !== f.default && (
                <>
                  {!v && "Left empty, it isn't shown. "}
                  <button type="button" className="st-ts-reset" onClick={() => onChange(f.default)}>
                    Back to “{f.default}”
                  </button>
                </>
              )}
            </p>
          )}
        </div>
      );
    }
    case "select":
      return (
        <div>
          <label className="label" htmlFor={id}>
            {f.label}
          </label>
          <select id={id} className="input" value={typeof value === "string" ? value : f.default} onChange={(e) => onChange(e.target.value)}>
            {f.options.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
          {f.hint && <p className="hint">{f.hint}</p>}
        </div>
      );
    case "color": {
      const role = f.key.endsWith("bg") ? "bg" : f.key.endsWith("fg") ? "fg" : "accent";
      const fallback = palette[role];
      const v = typeof value === "string" ? value : null;
      // Text against background, and the accent against the background, should stay readable.
      const bg = (typeof all?.color_bg === "string" ? all.color_bg : null) ?? palette.bg;
      const ratio = role === "bg" ? null : contrast(v ?? fallback, bg);
      return (
        <div>
          <label className="label" htmlFor={id}>
            {f.label}
          </label>
          <div className="st-ts-color">
            <input id={id} type="color" value={v ?? fallback} onChange={(e) => onChange(e.target.value)} />
            <code className="tabular">{(v ?? fallback).toUpperCase()}</code>
            {v ? (
              <button type="button" className="st-ts-reset" onClick={() => onChange(null)}>
                Use the palette&apos;s
              </button>
            ) : (
              <span className="hint">From the palette</span>
            )}
          </div>
          {ratio !== null && ratio < (role === "fg" ? 4.5 : 3) && (
            <p className="hint st-ts-warn">
              Hard to read on this background (contrast {ratio.toFixed(1)}:1). {role === "fg" ? "Text needs 4.5:1." : "Aim for 3:1."}
            </p>
          )}
        </div>
      );
    }
    case "image":
      return (
        <div>
          <p className="label">{f.label}</p>
          <FileUpload purpose="site-image" accept="image/png,image/jpeg,image/webp,image/gif" defaultValue={typeof value === "string" ? value : null} onChange={(v) => onChange(v || null)} />
          {f.hint && <p className="hint">{f.hint}</p>}
        </div>
      );
    case "images": {
      const list = Array.isArray(value) ? value : [];
      return <ImagesEditor f={f} list={list} onChange={onChange} />;
    }
    case "link": {
      const v = typeof value === "string" ? value : "";
      return (
        <div>
          <label className="label" htmlFor={id}>
            {f.label}
          </label>
          <input id={id} className="input" type="url" value={v} placeholder={f.placeholder ?? "https://"} onChange={(e) => onChange(e.target.value.trim() || null)} />
          {f.pdf && (
            <div className="mt-2">
              <FileUpload purpose="site-file" accept="application/pdf" label="Upload a PDF" emptyHint="PDF, up to 10 MB" onChange={(u) => u && onChange(u)} />
            </div>
          )}
          {f.hint && <p className="hint">{f.hint}</p>}
        </div>
      );
    }
    case "video": {
      const v = typeof value === "string" ? value : "";
      return (
        <div>
          <label className="label" htmlFor={id}>
            {f.label}
          </label>
          <input id={id} className="input" value={v} placeholder="A YouTube or Vimeo link, or upload a short MP4" onChange={(e) => onChange(e.target.value.trim() || null)} />
          <div className="mt-2">
            <FileUpload purpose="site-video" accept="video/mp4,video/webm" label="Upload a clip" emptyHint="MP4 or WebM, up to 100 MB" onChange={(u) => u && onChange(u)} />
          </div>
          {f.hint && <p className="hint">{f.hint}</p>}
        </div>
      );
    }
  }
}

function move<T>(xs: T[], i: number, d: number) {
  const j = i + d;
  if (j < 0 || j >= xs.length) return xs;
  const out = [...xs];
  [out[i], out[j]] = [out[j], out[i]];
  return out;
}

function ImagesEditor({ f, list, onChange }: { f: Extract<ItemField, { kind: "images" }>; list: string[]; onChange: (v: Scalar) => void }) {
  // A fresh drop zone after each upload, so it's ready for the next picture.
  const [n, setN] = useState(0);
  return (
    <div>
      <p className="label">
        {f.label} <span className="st-ts-count tabular">{list.length} / {f.max}</span>
      </p>
      {list.length > 0 && (
        <ul className="st-ts-imgs">
          {list.map((src, i) => (
            <li key={`${src}-${i}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} alt="" />
              <span className="st-ts-row-tools">
                <button type="button" aria-label="Move earlier" disabled={i === 0} onClick={() => onChange(move(list, i, -1))}>
                  ↑
                </button>
                <button type="button" aria-label="Move later" disabled={i === list.length - 1} onClick={() => onChange(move(list, i, 1))}>
                  ↓
                </button>
                <button type="button" aria-label="Remove picture" onClick={() => onChange(list.filter((_, k) => k !== i))}>
                  <Icon name="close" size={13} />
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}
      {list.length < f.max && (
        <FileUpload
          key={n}
          purpose="site-image"
          accept="image/png,image/jpeg,image/webp,image/gif"
          label="Add a picture"
          onChange={(v) => {
            if (!v) return;
            onChange([...list, v]);
            setN((k) => k + 1);
          }}
        />
      )}
      {f.hint && <p className="hint">{f.hint}</p>}
    </div>
  );
}

function ListEditor({ f, value, onChange, palette }: { f: Extract<Field, { kind: "list" }>; value: Item[]; onChange: (v: Value) => void; palette: Palette }) {
  const blank = () => Object.fromEntries(f.fields.map((s) => [s.key, s.default])) as Item;
  return (
    <fieldset className="st-ts-list">
      <legend className="label">
        {f.label} <span className="st-ts-count tabular">{value.length} / {f.max}</span>
      </legend>
      {f.hint && <p className="hint">{f.hint}</p>}
      {value.map((item, i) => (
        <div key={i} className="st-ts-item">
          <div className="st-ts-item-h">
            <span className="tabular">
              {f.item} {i + 1}
            </span>
            <span className="st-ts-row-tools">
              <button type="button" aria-label={`Move ${f.item.toLowerCase()} ${i + 1} up`} disabled={i === 0} onClick={() => onChange(move(value, i, -1))}>
                ↑
              </button>
              <button type="button" aria-label={`Move ${f.item.toLowerCase()} ${i + 1} down`} disabled={i === value.length - 1} onClick={() => onChange(move(value, i, 1))}>
                ↓
              </button>
              <button type="button" aria-label={`Remove ${f.item.toLowerCase()} ${i + 1}`} onClick={() => onChange(value.filter((_, k) => k !== i))}>
                <Icon name="trash" size={13} />
              </button>
            </span>
          </div>
          {f.fields.map((sub) => (
            <ScalarEditor key={sub.key} f={sub} value={item[sub.key] ?? sub.default} palette={palette} onChange={(v) => onChange(value.map((it, k) => (k === i ? { ...it, [sub.key]: v } : it)))} />
          ))}
        </div>
      ))}
      {value.length < f.max && (
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => onChange([...value, blank()])}>
          <Icon name="plus" size={14} /> Add {f.item.toLowerCase()}
        </button>
      )}
    </fieldset>
  );
}

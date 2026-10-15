"use client";

/**
 * The command palette (⌘K / Ctrl K, or "/" when you're not typing): every
 * place in the dashboard, the common "new" actions, your clients, your site
 * and your account, one keystroke away. A pane of liquid glass over the page.
 *
 * Accessible as a modal combobox: the input owns focus, arrow keys move the
 * active option (aria-activedescendant), Enter runs it, Escape closes and
 * hands focus back to wherever it was.
 */
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { Icon } from "@/components/icons/icon";
import type { GlyphName } from "@/components/icons/glyphs";
import { useGlass } from "@/components/glass/glass";
import { NAV_ITEMS } from "./nav-data";
import { SHOP_ENABLED } from "@backend/config/features";
import { fuzzy } from "@/lib/fuzzy";
import { signOut } from "@/app/(auth)/actions";
import { openReport } from "./report";

const OPEN = "dailie:palette";
const STATE = "dailie:palette-state";

export function openPalette() {
  window.dispatchEvent(new CustomEvent(OPEN, { detail: true }));
}

/** `soon`: listed so it can be found, labelled "Soon", and does nothing when chosen. */
type Cmd = { id: string; group: string; label: string; icon: GlyphName; keywords?: string; hint?: string; soon?: boolean; run: () => void };

const isMac = () => /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
const noop = () => () => {};

/** "⌘K" on Apple devices, "Ctrl K" elsewhere (server render assumes Apple, then corrects). */
export function useShortcutLabel() {
  return useSyncExternalStore(noop, () => (isMac() ? "⌘K" : "Ctrl K"), () => "⌘K");
}

function editable(t: EventTarget | null) {
  const el = t as HTMLElement | null;
  return !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));
}

export function CommandPalette({ clients, site }: { clients: { id: string; name: string }[]; site: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const signOutForm = useRef<HTMLFormElement>(null);

  useEffect(() => {
    const onOpen = () => setOpen(true);
    const onKey = (e: KeyboardEvent) => {
      if ((e.key === "k" || e.key === "K") && (e.metaKey || e.ctrlKey) && !e.altKey) {
        e.preventDefault();
        setOpen((o) => !o);
      } else if (e.key === "/" && !e.metaKey && !e.ctrlKey && !e.altKey && !editable(e.target)) {
        e.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener(OPEN, onOpen);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener(OPEN, onOpen);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  useEffect(() => {
    window.dispatchEvent(new CustomEvent(STATE, { detail: open }));
  }, [open]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 1800);
    return () => clearTimeout(t);
  }, [toast]);

  const commands = useMemo<Cmd[]>(() => {
    const go = (href: string) => () => router.push(href);
    return [
      ...NAV_ITEMS.map((n): Cmd =>
        n.soon
          ? { id: `go:${n.href}`, group: "Go to", label: n.label, icon: n.icon, keywords: n.keywords, hint: "Soon", soon: true, run: () => {} }
          : { id: `go:${n.href}`, group: "Go to", label: n.label, icon: n.icon, keywords: n.keywords, run: go(n.href) },
      ),
      { id: "new:client", group: "Create", label: "New client", icon: "plus", keywords: "add delivery engagement", run: go("/dashboard/clients/new") },
      { id: "new:project", group: "Create", label: "Add a portfolio project", icon: "work", keywords: "new work reel", run: go("/dashboard/work") },
      ...(SHOP_ENABLED ? [{ id: "new:product", group: "Create", label: "Add a shop product", icon: "shop", keywords: "new lut preset sell", run: go("/dashboard/shop") } satisfies Cmd] : []),
      ...clients.map((c) => ({ id: `client:${c.id}`, group: "Clients", label: c.name, icon: "clients" as const, hint: "Client", run: go(`/dashboard/clients/${c.id}`) })),
      { id: "site:open", group: "Your site", label: "Open your site", icon: "external", hint: site.replace(/^https?:\/\//, ""), keywords: "view live portfolio", run: () => window.open(site, "_blank", "noopener,noreferrer") },
      {
        id: "site:copy",
        group: "Your site",
        label: "Copy your site link",
        icon: "globe",
        keywords: "share url address",
        run: () =>
          navigator.clipboard
            ?.writeText(site)
            .then(() => setToast("Site link copied"))
            .catch(() => setToast("Couldn't copy the link")),
      },
      { id: "acct:payments", group: "Account", label: "Razorpay and payouts", icon: "card", keywords: "payments keys connect", run: go("/dashboard/settings#payments") },
      { id: "help:report", group: "Account", label: "Report a problem", icon: "note", keywords: "bug feedback help broken issue support", run: openReport },
      { id: "acct:signout", group: "Account", label: "Sign out", icon: "signout", keywords: "log out", run: () => signOutForm.current?.requestSubmit() },
    ];
  }, [clients, site, router]);

  return (
    <>
      {open && <Dialog commands={commands} onClose={() => setOpen(false)} />}
      {toast && (
        <div className="glass cmdk-toast" role="status">
          <Icon name="approve" size={16} /> {toast}
        </div>
      )}
      <form ref={signOutForm} action={signOut} hidden />
    </>
  );
}

function Highlight({ text, hits }: { text: string; hits: number[] }) {
  if (!hits.length) return <>{text}</>;
  const set = new Set(hits);
  const out: ReactNode[] = [];
  let run = "", on = false;
  const flush = (k: number) => {
    if (run) out.push(on ? <mark key={k}>{run}</mark> : run);
    run = "";
  };
  [...text].forEach((ch, i) => {
    const hit = set.has(i);
    if (hit !== on) {
      flush(i);
      on = hit;
    }
    run += ch;
  });
  flush(text.length);
  return <>{out}</>;
}

function Dialog({ commands, onClose }: { commands: Cmd[]; onClose: () => void }) {
  const panel = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const [closing, setClosing] = useState(false);
  const id = useId();
  // Heavy frost in the middle (results must stay legible over any screen),
  // refraction and dispersion at the rim.
  useGlass(panel, { radius: 22, bezel: 26, strength: 34, dispersion: 0.6, blur: 9, saturate: 1.5 });

  const results = useMemo(() => {
    if (!q.trim()) {
      // Resting list: everything, but only the first few clients (typing finds the rest).
      let clientsShown = 0;
      return commands.filter((c) => c.group !== "Clients" || clientsShown++ < 4).map((c) => ({ c, hits: [] as number[] }));
    }
    return commands
      .map((c) => {
        const byLabel = fuzzy(q, c.label);
        const byKeys = c.keywords ? fuzzy(q, c.keywords) : { score: -1, hits: [] };
        const score = Math.max(byLabel.score, byKeys.score >= 0 ? byKeys.score * 0.6 : -1);
        return { c, hits: byLabel.score >= 0 ? byLabel.hits : [], score };
      })
      .filter((r) => r.score >= 0)
      .sort((a, b) => b.score - a.score);
  }, [q, commands]);

  const close = useCallback(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) onClose();
    else setClosing(true);
  }, [onClose]);

  // Focus in on open; back out on close. Lock the page behind.
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    input.current?.focus();
    const html = document.documentElement;
    const gutter = window.innerWidth - html.clientWidth;
    const prev = { overflow: html.style.overflow, pad: document.body.style.paddingRight };
    html.style.overflow = "hidden";
    if (gutter > 0) document.body.style.paddingRight = `${gutter}px`;
    return () => {
      html.style.overflow = prev.overflow;
      document.body.style.paddingRight = prev.pad;
      before?.focus?.({ preventScroll: true });
    };
  }, []);

  useEffect(() => {
    list.current?.querySelector(`[data-i="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  const run = (i: number) => {
    const r = results[i];
    if (!r || r.c.soon) return;
    onClose();
    r.c.run();
  };

  const onKey = (e: React.KeyboardEvent) => {
    const n = results.length;
    if (e.key === "ArrowDown" || (e.key === "n" && e.ctrlKey)) {
      e.preventDefault();
      if (n) setActive((a) => (a + 1) % n);
    } else if (e.key === "ArrowUp" || (e.key === "p" && e.ctrlKey)) {
      e.preventDefault();
      if (n) setActive((a) => (a - 1 + n) % n);
    } else if (e.key === "Home" && n) {
      e.preventDefault();
      setActive(0);
    } else if (e.key === "End" && n) {
      e.preventDefault();
      setActive(n - 1);
    } else if (e.key === "Enter") {
      e.preventDefault();
      run(active);
    } else if (e.key === "Escape") {
      e.preventDefault();
      close();
    } else if (e.key === "Tab") {
      // The input is the only stop in the dialog: keep focus here.
      e.preventDefault();
    }
  };

  const grouped = !q.trim();
  return (
    <div className="cmdk" data-closing={closing ? "" : undefined}>
      <div className="cmdk-scrim" onClick={close} aria-hidden="true" />
      <div className="cmdk-shade" aria-hidden="true" />
      <div
        ref={panel}
        className="glass cmdk-panel"
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
        onAnimationEnd={(e) => closing && e.target === e.currentTarget && onClose()}
      >
        <div className="cmdk-field">
          <Icon name="search" size={18} />
          <input
            ref={input}
            className="cmdk-input"
            placeholder="Search or jump to…"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setActive(0);
            }}
            onKeyDown={onKey}
            role="combobox"
            aria-expanded="true"
            aria-controls={`${id}-list`}
            aria-activedescendant={results.length ? `${id}-${active}` : undefined}
            aria-autocomplete="list"
            autoComplete="off"
            spellCheck={false}
          />
          <kbd className="cmdk-esc">esc</kbd>
        </div>
        <ul ref={list} id={`${id}-list`} className="cmdk-list" role="listbox" aria-label="Commands">
          {results.length === 0 && <li className="cmdk-empty">Nothing matches &ldquo;{q}&rdquo;.</li>}
          {results.map((r, i) => {
            const head = grouped && (i === 0 || results[i - 1].c.group !== r.c.group) ? r.c.group : null;
            return (
              <li key={r.c.id} role="presentation">
                {head && (
                  <p className="cmdk-group" aria-hidden="true">
                    {head}
                  </p>
                )}
                <div
                  id={`${id}-${i}`}
                  data-i={i}
                  role="option"
                  aria-selected={i === active}
                  aria-disabled={r.c.soon || undefined}
                  className={`cmdk-item ${r.c.soon ? "is-soon" : ""}`}
                  onPointerMove={() => i !== active && setActive(i)}
                  onClick={() => run(i)}
                >
                  <span className="cmdk-icon">
                    <Icon name={r.c.icon} size={17} />
                  </span>
                  <span className="cmdk-label">
                    <Highlight text={r.c.label} hits={r.hits} />
                  </span>
                  <span className="cmdk-hint">{r.c.hint ?? (grouped ? "" : r.c.group)}</span>
                  <span className="cmdk-enter" aria-hidden="true">
                    ↵
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
        <div className="cmdk-foot" aria-hidden="true">
          <span>
            <kbd>↑</kbd>
            <kbd>↓</kbd> to move
          </span>
          <span>
            <kbd>↵</kbd> to open
          </span>
        </div>
      </div>
    </div>
  );
}

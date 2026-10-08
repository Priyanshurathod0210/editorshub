import Link from "next/link";
import type { ReactNode } from "react";
import { DepthIcon } from "@/components/icons/depth-icon";
import { Icon } from "@/components/icons/icon";
import type { GlyphName } from "@/components/icons/glyphs";

/**
 * The head of a dashboard screen: back link, title, and either a sentence of
 * description or a slate (facts in mono capitals, separated by dots). The
 * title is handed to the top bar as it scrolls away (components/dash/chrome).
 */
export function PageHeader({
  title,
  description,
  slate,
  actions,
  back,
}: {
  title: ReactNode;
  description?: ReactNode;
  slate?: ReactNode[];
  actions?: ReactNode;
  back?: { href: string; label: string };
}) {
  const facts = slate?.filter((f) => f !== null && f !== undefined && f !== false && f !== "");
  return (
    <div className="dash-head">
      {back && (
        <Link href={back.href} className="dash-back">
          <Icon name="arrow" size={15} className="dash-back-i" /> {back.label}
        </Link>
      )}
      <div className="dash-head-row">
        <div className="min-w-0">
          <h1 className="display-md" data-page-title>
            {title}
          </h1>
          {description && <p className="dash-head-desc">{description}</p>}
          {facts && facts.length > 0 && (
            <p className="desk-slate cap">
              {facts.map((f, i) => (
                <span key={i}>{f}</span>
              ))}
            </p>
          )}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      <div className="dash-rule" aria-hidden="true" />
    </div>
  );
}

export function Section({ title, description, children, actions, icon, id }: { title: string; description?: ReactNode; children: ReactNode; actions?: ReactNode; icon?: GlyphName; id?: string }) {
  return (
    <section className="card mb-6" id={id}>
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-hairline px-6 py-5">
        <div className="flex min-w-0 items-start gap-3">
          {icon && <DepthIcon name={icon} size={17} className="mt-[1px]" />}
          <div className="min-w-0">
            <h2 className="text-[16px] font-semibold tracking-[-0.01em]">{title}</h2>
            {description && <p className="mt-1 text-[14px] text-body">{description}</p>}
          </div>
        </div>
        {actions}
      </div>
      <div className="p-6">{children}</div>
    </section>
  );
}

export function Field({ label, name, hint, children }: { label: string; name?: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <div>
      <label className="label" htmlFor={name}>
        {label}
      </label>
      {children}
      {hint && <p className="hint">{hint}</p>}
    </div>
  );
}

/** Empty states: a lit glass plate with the glyph for what isn't here yet, one line, one action. */
export function EmptyState({ title, body, action, icon = "play" }: { title: string; body: ReactNode; action?: ReactNode; icon?: GlyphName }) {
  return (
    <div className="empty">
      <DepthIcon name={icon} size={22} plate className="empty-mark" />
      <p className="empty-h">{title}</p>
      <p className="empty-b">{body}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const s = (parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "");
  return s.toUpperCase() || "?";
}

/** A person in initials. Decorative: the name is always written next to it. */
export function Monogram({ name, large = false }: { name: string; large?: boolean }) {
  return (
    <span className={`dash-mono ${large ? "dash-mono-lg" : ""}`} aria-hidden="true">
      {initials(name)}
    </span>
  );
}

/** A secondary form or list folded away until it's wanted. */
export function Disclose({ title, hint, open, id, icon = "plus", children }: { title: ReactNode; hint?: ReactNode; open?: boolean; id?: string; icon?: "plus" | "arrow"; children: ReactNode }) {
  return (
    <details className="dash-disclose" open={open} id={id}>
      <summary>
        <span className={`dash-disclose-i ${icon === "arrow" ? "is-arrow" : ""}`} aria-hidden="true">
          <Icon name={icon} size={14} weight={2.2} />
        </span>
        {title}
        {hint && <span className="dash-disclose-hint">{hint}</span>}
      </summary>
      <div className="dash-disclose-body">{children}</div>
    </details>
  );
}

export function Stat({ label, value, sub }: { label: string; value: ReactNode; sub?: ReactNode }) {
  return (
    <div className="card stat">
      <p className="stat-k">{label}</p>
      <p className="stat-v">{value}</p>
      {sub && <p className="stat-sub">{sub}</p>}
    </div>
  );
}

const statusStyles: Record<string, string> = {
  draft: "",
  in_review: "badge-preview",
  changes_requested: "badge-warning",
  approved: "badge-success",
  issued: "badge-warning",
  paid: "badge-success",
  void: "",
  active: "badge-success",
  trialing: "badge-preview",
  past_due: "badge-error",
  cancelled: "",
  expired: "badge-error",
  pending: "",
  processing: "badge-preview",
  ready: "badge-success",
  failed: "badge-error",
  locked: "badge-dark",
  unlocked: "badge-success",
  waiting: "badge-warning",
  created: "",
  closed: "",
  pending_payment: "badge-warning",
};

const statusLabels: Record<string, string> = {
  issued: "Open",
  in_review: "In review",
  changes_requested: "Changes requested",
  past_due: "Past due",
  pending_payment: "Awaiting payment",
  one_time: "One-time",
  retainer: "Retainer",
  open_tab: "Open tab",
};

export function StatusBadge({ status, label }: { status: string; label?: string }) {
  const text = label ?? statusLabels[status] ?? status.replace(/_/g, " ");
  return <span className={`badge badge-dot ${statusStyles[status] ?? ""}`}>{text && text[0].toUpperCase() + text.slice(1)}</span>;
}

export function billingLabel(b: string) {
  return statusLabels[b] ?? b;
}

export function Mono({ children }: { children: ReactNode }) {
  return <span className="font-mono text-[13px]">{children}</span>;
}

export function fmtDate(iso: string | null | undefined, withTime = false) {
  if (!iso) return "-";
  return new Date(iso).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    ...(withTime ? { hour: "numeric", minute: "2-digit" } : {}),
    timeZone: "Asia/Kolkata",
  });
}

export function timecode(sec: number | null | undefined) {
  if (sec == null) return "";
  const s = Math.max(0, sec);
  const m = Math.floor(s / 60);
  const r = Math.floor(s % 60);
  const f = Math.floor((s % 1) * 24);
  return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}:${String(f).padStart(2, "0")}`;
}

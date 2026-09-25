import Link from "next/link";
import type { ReactNode } from "react";

export function PageHeader({ title, description, actions, back }: { title: string; description?: ReactNode; actions?: ReactNode; back?: { href: string; label: string } }) {
  return (
    <div className="mb-8">
      {back && (
        <Link href={back.href} className="text-[13px] text-body hover:text-ink">
          ← {back.label}
        </Link>
      )}
      <div className="mt-1 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="display-md">{title}</h1>
          {description && <p className="mt-2 max-w-2xl text-[15px] text-body">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
    </div>
  );
}

export function Section({ title, description, children, actions }: { title: string; description?: ReactNode; children: ReactNode; actions?: ReactNode }) {
  return (
    <section className="card mb-6">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-hairline px-6 py-5">
        <div>
          <h2 className="text-[16px] font-semibold">{title}</h2>
          {description && <p className="mt-1 text-[14px] text-body">{description}</p>}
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

export function EmptyState({ title, body, action }: { title: string; body: ReactNode; action?: ReactNode }) {
  return (
    <div className="rounded-[12px] border border-dashed border-hairline-strong px-6 py-12 text-center">
      <p className="text-[16px] font-semibold">{title}</p>
      <p className="mx-auto mt-2 max-w-md text-[14px] text-body">{body}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Stat({ label, value, sub }: { label: string; value: ReactNode; sub?: ReactNode }) {
  return (
    <div className="card p-5">
      <p className="caption-upper text-body">{label}</p>
      <p className="display-sm mt-2">{value}</p>
      {sub && <p className="mt-1 text-[13px] text-body">{sub}</p>}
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
  in_review: "In review",
  changes_requested: "Changes requested",
  past_due: "Past due",
  pending_payment: "Awaiting payment",
  one_time: "One-time",
  retainer: "Retainer",
  open_tab: "Open tab",
};

export function StatusBadge({ status, label }: { status: string; label?: string }) {
  return <span className={`badge badge-dot ${statusStyles[status] ?? ""}`}>{label ?? statusLabels[status] ?? status.replace(/_/g, " ")}</span>;
}

export function billingLabel(b: string) {
  return statusLabels[b] ?? b;
}

export function Mono({ children }: { children: ReactNode }) {
  return <span className="font-mono text-[13px]">{children}</span>;
}

export function fmtDate(iso: string | null | undefined, withTime = false) {
  if (!iso) return "—";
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

import Link from "next/link";
import { requireEditor } from "@/server/auth";
import { createAdminClient } from "@backend/db/admin";
import { StatusBadge, fmtDate, EmptyState } from "@/components/ui";
import { DepthIcon } from "@/components/icons/depth-icon";
import { Icon } from "@/components/icons/icon";
import { CountUp, SunGreeting } from "@/components/dash/motion";
import type { Deliverable, Invoice } from "@backend/db/types";
import { loadReviewQueue } from "@/server/reviews";
import { reviewHref } from "@/lib/review-queue";

export const metadata = { title: "Overview" };

const ACTIONS: Record<string, string> = {
  "invoice.issued": "Invoice issued",
  "invoice.paid": "Invoice paid",
  "invoice.void": "Invoice voided",
  "deliverable.approved": "Client approved a cut",
  "deliverable.changes_requested": "Client asked for changes",
  "retainer.cycle_opened": "Retainer month started",
  "retainer.payment_failed": "Retainer payment failed",
  "retainer.cancelled": "Retainer cancelled",
  "order.paid": "Shop sale",
};

export default async function Overview({ searchParams }: PageProps<"/dashboard">) {
  const { supabase, editor } = await requireEditor();
  const sp = await searchParams;
  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString();

  const [delivs, openInv, paidInv, msgs, work, clients, pay, log, queue] = await Promise.all([
    supabase.from("deliverables").select("id,title,status,updated_at,client_id,unlocked_at,awaiting_cycle").order("updated_at", { ascending: false }).limit(50),
    supabase.from("invoices").select("id,total_paise").eq("status", "issued"),
    supabase.from("invoices").select("total_paise").eq("status", "paid").gte("paid_at", monthStart),
    supabase.from("contact_messages").select("id", { count: "exact", head: true }).is("read_at", null),
    supabase.from("portfolio_projects").select("id", { count: "exact", head: true }),
    supabase.from("clients").select("id,name"),
    createAdminClient().from("editor_payment_accounts").select("editor_id", { count: "exact", head: true }).eq("editor_id", editor.id),
    supabase.from("audit_log").select("*").order("created_at", { ascending: false }).limit(12),
    loadReviewQueue(supabase),
  ]);

  const deliverables = (delivs.data ?? []) as Pick<Deliverable, "id" | "title" | "status" | "client_id" | "unlocked_at" | "awaiting_cycle">[];
  const clientName = new Map((clients.data ?? []).map((c) => [c.id, c.name]));
  // Change requests and open client notes, straight to the version they're on.
  const needsYou = queue.filter((i) => i.needsYou);
  const inReview = deliverables.filter((d) => d.status === "in_review").length;
  const outstanding = ((openInv.data ?? []) as Pick<Invoice, "total_paise">[]).reduce((s, i) => s + i.total_paise, 0);
  const paidMonth = ((paidInv.data ?? []) as Pick<Invoice, "total_paise">[]).reduce((s, i) => s + i.total_paise, 0);

  const checklist = [
    { done: (work.count ?? 0) > 0, label: "Add your first project", href: "/dashboard/work" },
    { done: editor.published, label: "Publish your site", href: "/dashboard/site" },
    { done: (clients.data ?? []).length > 0, label: "Add a client", href: "/dashboard/clients/new" },
    { done: (pay.count ?? 0) > 0, label: "Connect Razorpay to get paid", href: "/dashboard/settings#payments" },
  ];

  const done = checklist.filter((c) => c.done).length;
  const moneyActions = new Set(["invoice.paid", "order.paid", "retainer.cycle_opened"]);
  const clientActions = new Set(["deliverable.approved", "deliverable.changes_requested"]);

  const paidCount = paidInv.data?.length ?? 0;
  const openCount = openInv.data?.length ?? 0;

  return (
    <>
      {sp.welcome && (
        <div className="card dash-welcome">
          <DepthIcon name="site" size={22} plate />
          <div>
            <p className="dash-welcome-h">Your site exists. Now make it yours.</p>
            <p className="dash-welcome-b">Add a few projects, pick your palette, then publish. Clients and invoices are ready whenever you are.</p>
          </div>
          <Link href="/dashboard/site" className="btn btn-primary btn-sm">
            Set up your site
          </Link>
        </div>
      )}
      <div className="dash-head">
        <SunGreeting name={editor.display_name.split(" ")[0]} />
        <div className="dash-head-row">
          <p className="dash-head-desc !mt-0">Here&apos;s what&apos;s moving across your clients.</p>
          <Link href="/dashboard/clients" className="btn btn-primary">
            <Icon name="plus" size={16} weight={2} /> New delivery
          </Link>
        </div>
      </div>

      <div className="dash-strip">
        <Link href="/dashboard/clients" className="card dash-stat">
          <span className="dash-stat-k">
            <DepthIcon name="play" size={16} /> Waiting on clients
          </span>
          <span className="dash-stat-v">
            <CountUp value={inReview} />
          </span>
          <span className="dash-stat-sub">{inReview === 1 ? "cut" : "cuts"} in review</span>
        </Link>
        <a href="#changes" className={`card dash-stat ${needsYou.length ? "is-hot" : ""}`}>
          <span className="dash-stat-k">
            <DepthIcon name="note" size={16} tone={needsYou.length ? "rec" : "neutral"} /> Needs you
          </span>
          <span className="dash-stat-v">
            <CountUp value={needsYou.length} />
          </span>
          <span className="dash-stat-sub">{needsYou.length === 1 ? "cut with feedback" : "cuts with feedback"}</span>
        </a>
        <Link href="/dashboard/invoices" className="card dash-stat">
          <span className="dash-stat-k">
            <DepthIcon name="invoices" size={16} /> Outstanding
          </span>
          <span className="dash-stat-v">
            <CountUp value={outstanding} paise />
          </span>
          <span className="dash-stat-sub">
            {openCount} open {openCount === 1 ? "invoice" : "invoices"}
          </span>
        </Link>
        <Link href="/dashboard/invoices" className="card dash-stat">
          <span className="dash-stat-k">
            <DepthIcon name="rupee" size={16} /> Paid this month
          </span>
          <span className="dash-stat-v">
            <CountUp value={paidMonth} paise />
          </span>
          <span className="dash-stat-sub">
            {paidCount} {paidCount === 1 ? "invoice" : "invoices"} paid
            {(msgs.count ?? 0) > 0 && <> · {msgs.count} unread {msgs.count === 1 ? "message" : "messages"}</>}
          </span>
        </Link>
      </div>

      <div className="dash-cols">
        <section id="changes" className="card dash-panel">
          <div className="dash-panel-h">
            <h2>Client feedback</h2>
            <Link href="/dashboard/reviews" className="link">
              {needsYou.length ? `${needsYou.length} waiting on you` : "All reviews"}
            </Link>
          </div>
          {needsYou.length === 0 ? (
            <EmptyState icon="approve" title="Nothing waiting on you" body="When a client leaves notes and asks for changes, the cut shows up here." />
          ) : (
            <ul className="dash-queue">
              {needsYou.map((d, i) => (
                <li key={d.deliverableId}>
                  <Link href={reviewHref(d)}>
                    <span className="dash-queue-n tabular">{String(i + 1).padStart(2, "0")}</span>
                    <span className="min-w-0">
                      <span className="dash-queue-t">{d.title}</span>
                      <span className="dash-queue-c">
                        {clientName.get(d.clientId)}
                        {d.versionNumber ? ` · v${d.versionNumber}` : ""}
                        {d.openNotes ? ` · ${d.openNotes} open ${d.openNotes === 1 ? "note" : "notes"}` : ""}
                      </span>
                    </span>
                    {d.status === "changes_requested" ? <StatusBadge status={d.status} /> : <StatusBadge status="changes_requested" label="New notes" />}
                    <Icon name="arrow" size={16} className="dash-queue-go" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <div className="dash-stack">
          {checklist.some((c) => !c.done) && (
            <section className="card dash-panel">
              <div className="dash-panel-h">
                <h2>Getting set up</h2>
                <span className="tabular">
                  {done} of {checklist.length}
                </span>
              </div>
              <div className="dash-reel" aria-hidden="true">
                {checklist.map((c) => (
                  <i key={c.label} className={c.done ? "is-done" : ""} />
                ))}
              </div>
              <ul className="dash-checks">
                {checklist.map((c) => (
                  <li key={c.label}>
                    <span className={`dash-check ${c.done ? "is-done" : ""}`} aria-hidden="true">
                      {c.done && <Icon name="approve" size={18} weight={2} />}
                    </span>
                    {c.done ? (
                      <span className="dash-check-t is-done">
                        {c.label}
                        <span className="sr-only"> (done)</span>
                      </span>
                    ) : (
                      <Link href={c.href} className="dash-check-t">
                        {c.label}
                        <Icon name="arrow" size={14} />
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}
          <section className="card dash-panel">
            <div className="dash-panel-h">
              <h2>Activity</h2>
              <span>Latest first</span>
            </div>
            {(log.data ?? []).length === 0 ? (
              <p className="dash-quiet">No activity yet. Approvals, payments and sales land here.</p>
            ) : (
              <ul className="dash-log">
                {(log.data ?? []).map((l) => (
                  <li key={l.id} className={moneyActions.has(l.action) ? "is-money" : clientActions.has(l.action) ? "is-client" : ""}>
                    <span>{ACTIONS[l.action] ?? l.action}</span>
                    <time dateTime={l.created_at}>{fmtDate(l.created_at)}</time>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </>
  );
}

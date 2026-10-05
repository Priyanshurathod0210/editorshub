import Link from "next/link";
import { requireEditor } from "@/server/auth";
import { createAdminClient } from "@backend/db/admin";
import { StatusBadge, fmtDate, EmptyState } from "@/components/ui";
import { CountUp, SunGreeting } from "@/components/dash/motion";
import type { Deliverable, Invoice } from "@backend/db/types";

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

  const [delivs, openInv, paidInv, msgs, work, clients, pay, log] = await Promise.all([
    supabase.from("deliverables").select("id,title,status,updated_at,client_id,unlocked_at,awaiting_cycle").order("updated_at", { ascending: false }).limit(50),
    supabase.from("invoices").select("id,total_paise").eq("status", "issued"),
    supabase.from("invoices").select("total_paise").eq("status", "paid").gte("paid_at", monthStart),
    supabase.from("contact_messages").select("id", { count: "exact", head: true }).is("read_at", null),
    supabase.from("portfolio_projects").select("id", { count: "exact", head: true }),
    supabase.from("clients").select("id,name"),
    createAdminClient().from("editor_payment_accounts").select("editor_id", { count: "exact", head: true }).eq("editor_id", editor.id),
    supabase.from("audit_log").select("*").order("created_at", { ascending: false }).limit(12),
  ]);


  const deliverables = (delivs.data ?? []) as Pick<Deliverable, "id" | "title" | "status" | "client_id" | "unlocked_at" | "awaiting_cycle">[];
  const clientName = new Map((clients.data ?? []).map((c) => [c.id, c.name]));
  const needsYou = deliverables.filter((d) => d.status === "changes_requested");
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

  return (
    <>
      {sp.welcome && (
        <div className="card-dark mb-10 p-7">
          <p className="caption-upper text-sun">Welcome</p>
          <p className="display-sm mt-3">Your site exists. Now make it yours.</p>
          <p className="mt-2 max-w-xl text-[14px] text-on-dark-soft">Add a few projects, pick your palette, then publish. Clients and invoices are ready whenever you are.</p>
        </div>
      )}
      <div className="dash-head">
        <SunGreeting name={editor.display_name.split(" ")[0]} />
        <div className="dash-head-row">
          <p className="dash-head-desc !mt-0">Here&apos;s what&apos;s moving across your clients.</p>
          <Link href="/dashboard/clients" className="btn btn-primary">
            New delivery
          </Link>
        </div>
      </div>

      <div className="dash-strip">
        <Link href="/dashboard/clients" className="dash-stat">
          <p className="dash-stat-k">Waiting on clients</p>
          <p className="dash-stat-v"><CountUp value={inReview} /></p>
          <p className="dash-stat-sub">cuts in review</p>
        </Link>
        <a href="#changes" className={`dash-stat ${needsYou.length ? "is-hot" : ""}`}>
          <p className="dash-stat-k">{needsYou.length > 0 && <b>●</b>}Needs you</p>
          <p className="dash-stat-v"><CountUp value={needsYou.length} /></p>
          <p className="dash-stat-sub">change requests</p>
        </a>
        <Link href="/dashboard/invoices" className="dash-stat">
          <p className="dash-stat-k">Outstanding</p>
          <p className="dash-stat-v"><CountUp value={outstanding} paise /></p>
          <p className="dash-stat-sub">{openInv.data?.length ?? 0} open invoices</p>
        </Link>
        <Link href="/dashboard/messages" className="dash-stat">
          <p className="dash-stat-k">Paid this month</p>
          <p className="dash-stat-v"><CountUp value={paidMonth} paise /></p>
          <p className="dash-stat-sub">{msgs.count ?? 0} unread messages</p>
        </Link>
      </div>

      <div className="dash-cols">
        <section id="changes">
          <div className="dash-panel-h">
            <h2>Change requests</h2>
            <span>{needsYou.length} waiting on you</span>
          </div>
          {needsYou.length === 0 ? (
            <div className="pt-5">
              <EmptyState title="Nothing waiting on you" body="When a client leaves notes and asks for changes, the cut shows up here." />
            </div>
          ) : (
            <ul className="dash-queue">
              {needsYou.map((d, i) => (
                <li key={d.id}>
                  <Link href={`/dashboard/deliverables/${d.id}`}>
                    <span className="dash-queue-tc">{String(i + 1).padStart(2, "0")}</span>
                    <span>
                      <span className="dash-queue-t block">{d.title}</span>
                      <span className="dash-queue-c">{clientName.get(d.client_id)}</span>
                    </span>
                    <StatusBadge status={d.status} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <div className="space-y-10">
          {checklist.some((c) => !c.done) && (
            <section className="dash-checklist">
              <div className="dash-panel-h">
                <h2>Getting set up</h2>
                <span>
                  {done} / {checklist.length}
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
                    <span className={`dash-check ${c.done ? "is-done" : ""}`}>{c.done ? "✓" : ""}</span>
                    {c.done ? <span className="text-body line-through">{c.label}</span> : <Link href={c.href} className="link">{c.label}</Link>}
                  </li>
                ))}
              </ul>
            </section>
          )}
          <section>
            <div className="dash-panel-h">
              <h2>Activity</h2>
              <span>Latest first</span>
            </div>
            {(log.data ?? []).length === 0 ? (
              <p className="mt-4 text-[14px] text-body">No activity yet.</p>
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

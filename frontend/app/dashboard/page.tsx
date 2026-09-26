import Link from "next/link";
import { requireEditor } from "@/server/auth";
import { createAdminClient } from "@backend/db/admin";
import { formatINR } from "@backend/domain/money";
import { PageHeader, Stat, StatusBadge, fmtDate, EmptyState } from "@/components/ui";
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

  return (
    <>
      {sp.welcome && (
        <div className="card-dark mb-8 p-6">
          <p className="caption-upper text-on-dark-soft">Welcome</p>
          <p className="display-sm mt-2">Your site exists. Now make it yours.</p>
          <p className="mt-2 max-w-xl text-[14px] text-on-dark-soft">Add a few projects, pick your palette, then publish. Clients and invoices are ready whenever you are.</p>
        </div>
      )}
      <PageHeader title={`Hi, ${editor.display_name.split(" ")[0]}`} description="Here's what's moving across your clients." actions={<Link href="/dashboard/clients" className="btn btn-primary">New delivery</Link>} />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Waiting on clients" value={inReview} sub="cuts in review" />
        <Stat label="Needs you" value={needsYou.length} sub="change requests" />
        <Stat label="Outstanding" value={formatINR(outstanding)} sub={`${openInv.data?.length ?? 0} open invoices`} />
        <Stat label="Paid this month" value={formatINR(paidMonth)} sub={`${msgs.count ?? 0} unread messages`} />
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <section className="card">
          <div className="border-b border-hairline px-6 py-4">
            <h2 className="text-[16px] font-semibold">Change requests</h2>
          </div>
          {needsYou.length === 0 ? (
            <div className="p-6">
              <EmptyState title="Nothing waiting on you" body="When a client leaves notes and asks for changes, the cut shows up here." />
            </div>
          ) : (
            <ul>
              {needsYou.map((d) => (
                <li key={d.id} className="flex items-center justify-between border-b border-hairline px-6 py-4 last:border-0">
                  <div>
                    <Link href={`/dashboard/deliverables/${d.id}`} className="font-medium hover:underline">
                      {d.title}
                    </Link>
                    <p className="text-[13px] text-body">{clientName.get(d.client_id)}</p>
                  </div>
                  <StatusBadge status={d.status} />
                </li>
              ))}
            </ul>
          )}
        </section>

        <div className="space-y-6">
          {checklist.some((c) => !c.done) && (
            <section className="card p-6">
              <h2 className="text-[16px] font-semibold">Getting set up</h2>
              <ul className="mt-4 space-y-3">
                {checklist.map((c) => (
                  <li key={c.label} className="flex items-center gap-3 text-[14px]">
                    <span className={`grid h-5 w-5 place-items-center rounded-full border ${c.done ? "border-ink bg-ink text-white" : "border-hairline-strong"}`}>{c.done ? "✓" : ""}</span>
                    {c.done ? <span className="text-body line-through">{c.label}</span> : <Link href={c.href} className="hover:underline">{c.label}</Link>}
                  </li>
                ))}
              </ul>
            </section>
          )}
          <section className="card p-6">
            <h2 className="text-[16px] font-semibold">Activity</h2>
            {(log.data ?? []).length === 0 ? (
              <p className="mt-3 text-[14px] text-body">No activity yet.</p>
            ) : (
              <ul className="mt-4 space-y-3">
                {(log.data ?? []).map((l) => (
                  <li key={l.id} className="flex justify-between gap-4 text-[14px]">
                    <span>{ACTIONS[l.action] ?? l.action}</span>
                    <span className="shrink-0 text-[13px] text-body">{fmtDate(l.created_at)}</span>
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

import Link from "next/link";
import { requireEditor } from "@/server/auth";
import { ActionForm, Submit } from "@/components/action-form";
import { EmptyState, Field, PageHeader, Section, StatusBadge, fmtDate } from "@/components/ui";
import { Segmented } from "@/components/dash/segmented";
import { DepthIcon } from "@/components/icons/depth-icon";
import { Icon } from "@/components/icons/icon";
import { formatINR } from "@backend/domain/money";
import { requestNow } from "@/lib/time";
import type { Invoice } from "@backend/db/types";
import { createManualInvoice } from "./actions";
import "./invoices.css";

export const metadata = { title: "Invoices" };

const KIND: Record<string, string> = { one_time: "Project", batch: "Batch", retainer_cycle: "Retainer", overage: "Extra video", manual: "By hand" };
const FILTER_EMPTY: Record<string, string> = {
  all: "When a client approves a one-time cut, a retainer month starts, or you bill an open tab, the invoice appears here.",
  issued: "Nothing waiting for payment. Every invoice you've sent is settled.",
  paid: "No paid invoices yet. Payments land here the moment Razorpay confirms them.",
  void: "Nothing voided.",
};

function dueLabel(i: Invoice, now: number) {
  if (i.status === "paid") return { text: `Paid ${fmtDate(i.paid_at)}`, late: false };
  if (i.status !== "issued" || !i.due_at) return null;
  const days = Math.round((new Date(i.due_at).getTime() - now) / 86400000);
  if (days < 0) return { text: `Overdue ${-days} ${days === -1 ? "day" : "days"}`, late: true };
  if (days === 0) return { text: "Due today", late: false };
  return { text: `Due in ${days} ${days === 1 ? "day" : "days"}`, late: false };
}

export default async function InvoicesPage({ searchParams }: PageProps<"/dashboard/invoices">) {
  const sp = await searchParams;
  const status = typeof sp.status === "string" ? sp.status : "all";
  const { supabase } = await requireEditor();
  let q = supabase.from("invoices").select("*").order("created_at", { ascending: false }).limit(200);
  if (status !== "all") q = q.eq("status", status);
  const [{ data }, { data: clients }, { data: all }] = await Promise.all([
    q,
    supabase.from("clients").select("id,name").eq("archived", false).order("name"),
    supabase.from("invoices").select("status,total_paise,paid_at"),
  ]);
  const invoices = (data ?? []) as Invoice[];
  const names = new Map((clients ?? []).map((c) => [c.id, c.name]));
  const sum = (s: string) => (all ?? []).filter((i) => i.status === s).reduce((a, i) => a + i.total_paise, 0);
  const count = (s: string) => (all ?? []).filter((i) => i.status === s).length;
  const yearStart = new Date(new Date().getFullYear(), 3, 1); // Indian FY starts 1 April
  if (yearStart > new Date()) yearStart.setFullYear(yearStart.getFullYear() - 1);
  const fyPaid = (all ?? []).filter((i) => i.status === "paid" && i.paid_at && new Date(i.paid_at) >= yearStart);
  const fy = fyPaid.reduce((a, i) => a + i.total_paise, 0);
  const now = requestNow();
  const listed = invoices.filter((i) => i.status !== "void").reduce((a, i) => a + i.total_paise, 0);

  return (
    <>
      <PageHeader
        title="Invoices"
        description="Invoices are created automatically from approvals, batches and retainers. You can also raise one by hand."
        actions={
          (clients ?? []).length > 0 ? (
            <a href="#new" className="btn btn-primary">
              <Icon name="plus" size={16} weight={2} /> New invoice
            </a>
          ) : undefined
        }
      />

      <div className="card iv-figs">
        <div className="iv-fig">
          <p className="iv-fig-k">
            <DepthIcon name="invoices" size={15} tone={count("issued") ? "rec" : "neutral"} /> Outstanding
          </p>
          <p className="iv-fig-v tabular">{formatINR(sum("issued"))}</p>
          <p className="iv-fig-s">
            {count("issued")} open {count("issued") === 1 ? "invoice" : "invoices"}
          </p>
        </div>
        <div className="iv-fig">
          <p className="iv-fig-k">
            <DepthIcon name="rupee" size={15} /> Paid this financial year
          </p>
          <p className="iv-fig-v tabular">{formatINR(fy)}</p>
          <p className="iv-fig-s">Since 1 April {yearStart.getFullYear()}</p>
        </div>
        <div className="iv-fig">
          <p className="iv-fig-k">
            <DepthIcon name="approve" size={15} /> Paid, all time
          </p>
          <p className="iv-fig-v tabular">{formatINR(sum("paid"))}</p>
          <p className="iv-fig-s">
            {count("paid")} {count("paid") === 1 ? "invoice" : "invoices"}
          </p>
        </div>
      </div>

      <div className="iv-filter">
        <Segmented
          label="Filter invoices"
          active={status === "all" ? "/dashboard/invoices" : `/dashboard/invoices?status=${status}`}
          items={["all", "issued", "paid", "void"].map((s) => ({
            href: s === "all" ? "/dashboard/invoices" : `/dashboard/invoices?status=${s}`,
            label: s === "issued" ? "Open" : s[0].toUpperCase() + s.slice(1),
            count: s === "all" ? (all ?? []).length : count(s),
          }))}
        />
      </div>

      {invoices.length === 0 ? (
        <div className="card">
          <EmptyState icon="invoices" title="No invoices here" body={FILTER_EMPTY[status] ?? FILTER_EMPTY.all} />
        </div>
      ) : (
        <section className="card iv-list" aria-label="Invoices">
          <div className="iv-cols" aria-hidden="true">
            <span>Number</span>
            <span>Client</span>
            <span>Type</span>
            <span>Issued</span>
            <span>Status</span>
            <span className="text-right">Total</span>
          </div>
          <ul className="dash-rows">
            {invoices.map((i) => {
              const due = dueLabel(i, now);
              return (
                <li key={i.id} className={`iv-row ${i.status === "void" ? "is-void" : ""}`}>
                  <Link href={`/dashboard/invoices/${i.id}`} className="dash-stretch iv-no">
                    {i.number}
                  </Link>
                  <span className="iv-client">{names.get(i.client_id) ?? "-"}</span>
                  <span className="iv-kind">{KIND[i.kind]}</span>
                  <span className="iv-when">
                    <span>{i.issued_at ? fmtDate(i.issued_at) : "Not issued"}</span>
                    {i.status === "issued" && i.client_reported_paid_at ? (
                      <small className="is-claimed">Client says paid</small>
                    ) : (
                      due && <small className={due.late ? "is-late" : ""}>{due.text}</small>
                    )}
                  </span>
                  <StatusBadge status={i.status} />
                  <span className="iv-total tabular">{formatINR(i.total_paise)}</span>
                </li>
              );
            })}
          </ul>
          <div className="iv-foot">
            <span>
              {invoices.length} {invoices.length === 1 ? "invoice" : "invoices"}
              {status === "all" && count("void") > 0 && ", total leaves out voided ones"}
            </span>
            {status !== "void" && <b className="tabular">{formatINR(listed)}</b>}
          </div>
        </section>
      )}

      <div className="mt-8">
        <Section
          id="new"
          title="Raise an invoice by hand"
          description={
            <>
              One line per item: <span className="font-mono text-ink">Description | amount</span>. Not tied to any video, so it unlocks nothing.
            </>
          }
        >
          {(clients ?? []).length === 0 ? (
            <p className="text-[14px] text-body">
              <Link href="/dashboard/clients/new" className="link">
                Add a client
              </Link>{" "}
              first.
            </p>
          ) : (
            <ActionForm action={createManualInvoice} className="grid grid-cols-1 gap-5 md:grid-cols-3">
              <Field label="Client" name="client_id">
                <select id="client_id" name="client_id" className="input" required>
                  {(clients ?? []).map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Due in (days)" name="due_days">
                <input id="due_days" name="due_days" type="number" defaultValue={7} className="input tabular" />
              </Field>
              <Field label="Tax (₹)" name="tax" hint="Optional, e.g. 18% GST worked out by you.">
                <input id="tax" name="tax" inputMode="decimal" className="input tabular" />
              </Field>
              <div className="md:col-span-3">
                <Field label="Items" name="items">
                  <textarea id="items" name="items" rows={4} className="input iv-items" placeholder={"Shoot day travel | 4500\nStock footage licence | 2200"} required />
                </Field>
              </div>
              <div className="md:col-span-3">
                <Field label="Note" name="notes" hint="Printed at the foot of the invoice.">
                  <input id="notes" name="notes" className="input" />
                </Field>
              </div>
              <div className="dash-actions md:col-span-3">
                <label className="toggle mr-auto">
                  <input type="checkbox" name="send" defaultChecked className="switch" />
                  <span>Email it to the client</span>
                </label>
                <Submit>Issue invoice</Submit>
              </div>
            </ActionForm>
          )}
        </Section>
      </div>
    </>
  );
}

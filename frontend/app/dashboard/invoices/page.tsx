import Link from "next/link";
import { requireEditor } from "@/server/auth";
import { ActionForm, Submit } from "@/components/action-form";
import { EmptyState, Field, PageHeader, Section, Stat, StatusBadge, fmtDate } from "@/components/ui";
import { Segmented } from "@/components/dash/segmented";
import { formatINR } from "@backend/domain/money";
import type { Invoice } from "@backend/db/types";
import { createManualInvoice } from "./actions";

export const metadata = { title: "Invoices" };

const KIND: Record<string, string> = { one_time: "Project", batch: "Batch", retainer_cycle: "Retainer", overage: "Extra video", manual: "Manual" };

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
  const yearStart = new Date(new Date().getFullYear(), 3, 1); // Indian FY starts 1 April
  if (yearStart > new Date()) yearStart.setFullYear(yearStart.getFullYear() - 1);
  const fy = (all ?? []).filter((i) => i.status === "paid" && i.paid_at && new Date(i.paid_at) >= yearStart).reduce((a, i) => a + i.total_paise, 0);

  return (
    <>
      <PageHeader title="Invoices" description="Invoices are created automatically from approvals, batches and retainers. You can also raise one by hand." />
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <Stat label="Outstanding" value={formatINR(sum("issued"))} />
        <Stat label="Paid, all time" value={formatINR(sum("paid"))} />
        <Stat label="Paid this financial year" value={formatINR(fy)} />
      </div>
      <div className="mb-4">
        <Segmented
          label="Filter invoices"
          active={status === "all" ? "/dashboard/invoices" : `/dashboard/invoices?status=${status}`}
          items={["all", "issued", "paid", "void"].map((s) => ({
            href: s === "all" ? "/dashboard/invoices" : `/dashboard/invoices?status=${s}`,
            label: s === "issued" ? "Open" : s[0].toUpperCase() + s.slice(1),
            count: s === "all" ? (all ?? []).length : (all ?? []).filter((i) => i.status === s).length,
          }))}
        />
      </div>
      {invoices.length === 0 ? (
        <EmptyState title="No invoices here" body="When a client approves a one-time cut, or you bill an open tab, the invoice appears here." />
      ) : (
        <div className="card overflow-x-auto">
          <table className="table">
            <thead>
              <tr>
                <th>Number</th>
                <th>Client</th>
                <th>Type</th>
                <th>Issued</th>
                <th>Status</th>
                <th className="text-right">Total</th>
              </tr>
            </thead>
            <tbody>
              {invoices.map((i) => (
                <tr key={i.id}>
                  <td>
                    <Link href={`/dashboard/invoices/${i.id}`} className="font-mono text-[13px] hover:underline">
                      {i.number}
                    </Link>
                  </td>
                  <td>{names.get(i.client_id) ?? "-"}</td>
                  <td className="text-body">{KIND[i.kind]}</td>
                  <td className="text-body">{fmtDate(i.issued_at)}</td>
                  <td>
                    <StatusBadge status={i.status} />
                  </td>
                  <td className="text-right font-medium">{formatINR(i.total_paise)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="mt-8">
        <Section title="Raise an invoice by hand" description={<>One line per item: <span className="font-mono">Description | amount</span>. Not tied to any video, so it unlocks nothing.</>}>
          {(clients ?? []).length === 0 ? (
            <p className="text-[14px] text-body">Add a client first.</p>
          ) : (
            <ActionForm action={createManualInvoice} className="grid gap-4 md:grid-cols-3">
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
                <input id="due_days" name="due_days" type="number" defaultValue={7} className="input" />
              </Field>
              <Field label="Tax (₹)" name="tax" hint="Optional, e.g. 18% GST worked out by you.">
                <input id="tax" name="tax" inputMode="decimal" className="input" />
              </Field>
              <div className="md:col-span-3">
                <Field label="Items" name="items">
                  <textarea id="items" name="items" rows={3} className="input font-mono text-[13px]" placeholder={"Shoot day travel | 4500\nStock footage licence | 2200"} required />
                </Field>
              </div>
              <div className="md:col-span-3">
                <Field label="Note" name="notes">
                  <input id="notes" name="notes" className="input" />
                </Field>
              </div>
              <label className="flex items-center gap-2 text-[14px]">
                <input type="checkbox" name="send" defaultChecked className="h-4 w-4 accent-black" /> Email it to the client
              </label>
              <div className="md:col-span-3">
                <Submit>Issue invoice</Submit>
              </div>
            </ActionForm>
          )}
        </Section>
      </div>
    </>
  );
}

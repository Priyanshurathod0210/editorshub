import Link from "next/link";
import { notFound } from "next/navigation";
import { requireEditor } from "@/server/auth";
import { ActionForm, Submit } from "@/components/action-form";
import { InvoiceView } from "@/components/invoice-view";
import { PageHeader, fmtDate } from "@/components/ui";
import { PrintButton } from "@/components/print-button";
import { currentPortalUrl } from "@backend/delivery/portal";
import { CopyButton } from "@/components/copy-button";
import { formatINR } from "@backend/domain/money";
import type { Client, Invoice, InvoiceItem } from "@backend/db/types";
import { markPaidOffline, resendInvoice, voidInvoice } from "../actions";

export default async function InvoicePage({ params }: PageProps<"/dashboard/invoices/[id]">) {
  const { id } = await params;
  const { supabase, editor } = await requireEditor();
  const { data: inv } = await supabase.from("invoices").select("*").eq("id", id).maybeSingle<Invoice>();
  if (!inv) notFound();
  const [{ data: items }, { data: client }, { data: events }, portal] = await Promise.all([
    supabase.from("invoice_items").select("*").eq("invoice_id", id).order("created_at"),
    supabase.from("clients").select("*").eq("id", inv.client_id).single<Client>(),
    supabase.from("payment_events").select("*").eq("invoice_id", id).order("created_at", { ascending: false }),
    currentPortalUrl(inv.client_id),
  ]);
  const payUrl = portal ? `${portal.url}/invoices/${inv.id}` : null;

  return (
    <>
      <PageHeader title={`Invoice ${inv.number}`} back={{ href: "/dashboard/invoices", label: "Invoices" }} />
      <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
        <InvoiceView inv={inv} items={(items ?? []) as InvoiceItem[]} editor={editor} client={client!} />
        <aside className="space-y-4 print:hidden">
          {inv.status === "issued" && (
            <div className="card space-y-3 p-5">
              <p className="text-[14px] font-semibold">Waiting for {formatINR(inv.total_paise)}</p>
              {payUrl ? (
                <div className="flex items-center gap-2">
                  <CopyButton value={payUrl} label="Copy pay link" />
                  <a href={payUrl} target="_blank" rel="noreferrer" className="btn btn-secondary btn-sm">
                    Open ↗
                  </a>
                </div>
              ) : (
                <p className="text-[13px] text-body">
                  Your client has no active link. <Link href={`/dashboard/clients/${inv.client_id}`} className="link">Create one</Link> so they can pay.
                </p>
              )}
              <ActionForm action={resendInvoice.bind(null, inv.id)}>
                <Submit variant="secondary" className="w-full">
                  Email to client
                </Submit>
              </ActionForm>
              <ActionForm action={markPaidOffline.bind(null, inv.id)} confirm="Mark as paid outside the platform? Linked videos unlock immediately." className="space-y-2">
                <input name="note" placeholder="Reference (UPI ref, cheque no.)" className="input h-10 text-[13px]" />
                <Submit variant="secondary" className="w-full">
                  Mark paid offline
                </Submit>
              </ActionForm>
              <ActionForm action={voidInvoice.bind(null, inv.id)} confirm="Void this invoice? The client can no longer pay it.">
                <Submit variant="danger" className="w-full">
                  Void
                </Submit>
              </ActionForm>
            </div>
          )}
          <PrintButton />
          {(events ?? []).length > 0 && (
            <div className="card p-5">
              <p className="caption-upper text-body">Payment log</p>
              <ul className="mt-3 space-y-2 text-[13px]">
                {(events ?? []).map((e) => (
                  <li key={e.id}>
                    <span className="font-mono">{e.event_type}</span>
                    <span className="block text-body">
                      {e.source} · {fmtDate(e.created_at, true)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </aside>
      </div>
    </>
  );
}

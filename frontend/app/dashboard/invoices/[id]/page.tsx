import Link from "next/link";
import { notFound } from "next/navigation";
import { requireEditor } from "@/server/auth";
import { ActionForm, Submit } from "@/components/action-form";
import { InvoiceView } from "@/components/invoice-view";
import { PageHeader, fmtDate } from "@/components/ui";
import { PrintButton } from "@/components/print-button";
import { Icon } from "@/components/icons/icon";
import { currentPortalUrl } from "@backend/delivery/portal";
import { CopyButton } from "@/components/copy-button";
import { formatINR } from "@backend/domain/money";
import { requestNow } from "@/lib/time";
import type { Client, Invoice, InvoiceItem } from "@backend/db/types";
import { markPaidOffline, resendInvoice, voidInvoice } from "../actions";
import "../invoices.css";

const KIND: Record<string, string> = { one_time: "Project", batch: "Batch", retainer_cycle: "Retainer month", overage: "Extra video", manual: "By hand" };
const SOURCE: Record<string, string> = { checkout: "Client checkout", webhook: "Razorpay", simulator: "Test checkout", offline: "Recorded by you" };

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
  const late = inv.status === "issued" && inv.due_at && new Date(inv.due_at).getTime() < requestNow();

  return (
    <>
      <div className="print:hidden">
        <PageHeader
          title={`Invoice ${inv.number}`}
          description={
            <>
              <Link href={`/dashboard/clients/${inv.client_id}`} className="link">
                {client?.name}
              </Link>{" "}
              · {KIND[inv.kind] ?? inv.kind}
            </>
          }
          back={{ href: "/dashboard/invoices", label: "Invoices" }}
        />
      </div>
      <div className="iv-split">
        <aside className="iv-rail print:hidden" aria-label="Invoice actions">
          {inv.status === "issued" && (
            <section className="card iv-due" aria-labelledby="iv-due-h">
              <p id="iv-due-h" className="iv-due-k">
                Waiting for
              </p>
              <p className="iv-due-v tabular">{formatINR(inv.total_paise)}</p>
              <p className={`iv-due-s ${late ? "is-late" : ""}`}>{inv.due_at ? `${late ? "Was due" : "Due"} ${fmtDate(inv.due_at)}` : `Issued ${fmtDate(inv.issued_at)}`}</p>
              {payUrl ? (
                <div className="iv-due-link">
                  <CopyButton value={payUrl} label="Copy pay link" />
                  <a href={payUrl} target="_blank" rel="noreferrer" className="btn btn-secondary btn-sm">
                    Open <Icon name="external" size={13} />
                  </a>
                </div>
              ) : (
                <p className="note note-warn mt-4">
                  <span>
                    {client?.name.split(" ")[0]} has no live link to pay from.{" "}
                    <Link href={`/dashboard/clients/${inv.client_id}`} className="link">
                      Create one
                    </Link>
                    .
                  </span>
                </p>
              )}
              {inv.client_reported_paid_at && (
                <div className="iv-claimed" role="status">
                  <p className="iv-claimed-h">
                    <i aria-hidden="true" /> Client says they paid
                  </p>
                  <p className="iv-claimed-b">
                    {client?.name ?? "Your client"} reported a payment on {fmtDate(inv.client_reported_paid_at, true)}
                    {inv.client_payment_ref ? (
                      <>
                        , ref <span className="iv-claimed-ref">{inv.client_payment_ref}</span>
                      </>
                    ) : (
                      ", without a reference"
                    )}
                    .
                  </p>
                  <p className="iv-claimed-s">Check it reached your UPI or bank account, then mark it paid below. That unlocks their files.</p>
                </div>
              )}
              <div className="iv-acts">
                <ActionForm action={resendInvoice.bind(null, inv.id)}>
                  <Submit variant="secondary" className="w-full">
                    <Icon name="mail" size={15} /> Email to client
                  </Submit>
                </ActionForm>
                <ActionForm action={markPaidOffline.bind(null, inv.id)} confirm="Mark as paid outside the platform? Linked videos unlock immediately." className="iv-offline">
                  <label className="sr-only" htmlFor="iv-ref">
                    Payment reference
                  </label>
                  <input id="iv-ref" name="note" defaultValue={inv.client_payment_ref ?? ""} placeholder="Reference (UPI ref, cheque no.)" className="input h-10 text-[13px]" />
                  <Submit variant={inv.client_reported_paid_at ? "primary" : "secondary"} className="w-full">
                    Mark as paid
                  </Submit>
                </ActionForm>
                <ActionForm action={voidInvoice.bind(null, inv.id)} confirm="Void this invoice? The client can no longer pay it." className="iv-void">
                  <Submit variant="danger" className="btn-sm">
                    Void invoice
                  </Submit>
                </ActionForm>
              </div>
            </section>
          )}
          {inv.status === "paid" && (
            <section className="card iv-due" aria-labelledby="iv-paid-h">
              <p id="iv-paid-h" className="iv-due-k">
                Paid
              </p>
              <p className="iv-due-v tabular">{formatINR(inv.total_paise)}</p>
              <p className="iv-due-s is-paid">
                {fmtDate(inv.paid_at, true)}
                {inv.paid_via && ` · ${inv.paid_via === "offline" ? "recorded offline" : `via ${inv.paid_via[0].toUpperCase()}${inv.paid_via.slice(1)}`}`}
              </p>
            </section>
          )}
          <PrintButton />
          {(events ?? []).length > 0 && (
            <section className="card iv-log" aria-labelledby="iv-log-h">
              <h2 id="iv-log-h">Payment log</h2>
              <ul className="dash-log">
                {(events ?? []).map((e) => (
                  <li key={e.id} className={/captured|charged|paid|recorded/.test(e.event_type) ? "is-money" : ""}>
                    <span className="iv-log-t">{e.event_type}</span>
                    <time dateTime={e.created_at}>
                      {SOURCE[e.source] ?? e.source} · {fmtDate(e.created_at, true)}
                    </time>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </aside>
        <InvoiceView inv={inv} items={(items ?? []) as InvoiceItem[]} editor={editor} client={client!} />
      </div>
    </>
  );
}

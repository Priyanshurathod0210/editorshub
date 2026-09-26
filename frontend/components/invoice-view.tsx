import { formatINR } from "@backend/domain/money";
import { fmtDate, StatusBadge } from "@/components/ui";
import type { Client, Editor, Invoice, InvoiceItem } from "@backend/db/types";

/** Printable invoice, shared by the editor dashboard and client portal. */
export function InvoiceView({ inv, items, editor, client }: { inv: Invoice; items: InvoiceItem[]; editor: Editor; client: Client }) {
  return (
    <article className="card p-8 print:border-0 print:p-0">
      <div className="flex flex-wrap items-start justify-between gap-6">
        <div>
          <p className="caption-upper text-body">Invoice</p>
          <p className="display-sm mt-1 font-mono">{inv.number}</p>
        </div>
        <StatusBadge status={inv.status} />
      </div>
      <div className="mt-8 grid gap-6 text-[14px] sm:grid-cols-3">
        <div>
          <p className="caption-upper text-body">From</p>
          <p className="mt-1 font-medium">{editor.display_name}</p>
          {editor.business_address && <p className="whitespace-pre-line text-body">{editor.business_address}</p>}
          {editor.gstin && <p className="text-body">GSTIN {editor.gstin}</p>}
          {editor.contact_email && <p className="text-body">{editor.contact_email}</p>}
        </div>
        <div>
          <p className="caption-upper text-body">To</p>
          <p className="mt-1 font-medium">{client.name}</p>
          {client.company && <p className="text-body">{client.company}</p>}
          {client.email && <p className="text-body">{client.email}</p>}
        </div>
        <div>
          <p className="caption-upper text-body">Dates</p>
          <p className="mt-1">Issued {fmtDate(inv.issued_at)}</p>
          {inv.status === "paid" ? <p className="text-success">Paid {fmtDate(inv.paid_at)}</p> : <p className="text-body">Due {fmtDate(inv.due_at)}</p>}
        </div>
      </div>
      <table className="table mt-8">
        <thead>
          <tr>
            <th>Description</th>
            <th className="text-right">Amount</th>
          </tr>
        </thead>
        <tbody>
          {items.map((it) => (
            <tr key={it.id}>
              <td>{it.description}</td>
              <td className="text-right">{formatINR(it.amount_paise)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="ml-auto mt-4 max-w-xs space-y-1 text-[14px]">
        {inv.tax_paise > 0 && (
          <>
            <div className="flex justify-between text-body">
              <span>Subtotal</span>
              <span>{formatINR(inv.subtotal_paise)}</span>
            </div>
            <div className="flex justify-between text-body">
              <span>Tax</span>
              <span>{formatINR(inv.tax_paise)}</span>
            </div>
          </>
        )}
        <div className="flex justify-between border-t border-hairline-strong pt-2 text-[18px] font-semibold">
          <span>Total</span>
          <span>{formatINR(inv.total_paise)}</span>
        </div>
      </div>
      {inv.notes && <p className="mt-8 whitespace-pre-line text-[14px] text-body">{inv.notes}</p>}
      {inv.status === "paid" && inv.razorpay_payment_id && <p className="mt-6 font-mono text-[12px] text-muted">Payment ref {inv.razorpay_payment_id}</p>}
    </article>
  );
}

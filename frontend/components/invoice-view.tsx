import { formatINR } from "@backend/domain/money";
import { fmtDate, StatusBadge } from "@/components/ui";
import type { Client, Editor, Invoice, InvoiceItem } from "@backend/db/types";
import "@/app/dashboard/invoices/invoices.css";

/**
 * The invoice as a document, shared by the editor dashboard and the client
 * portal. On screen it sits on a lit slab; on paper it prints black on white
 * with nothing around it (invoices.css, @media print).
 */
export function InvoiceView({ inv, items, editor, client }: { inv: Invoice; items: InvoiceItem[]; editor: Editor; client: Client }) {
  return (
    <article className="card iv-doc" aria-label={`Invoice ${inv.number}`}>
      <header className="iv-doc-top">
        <div>
          <p className="iv-doc-from">{editor.display_name}</p>
          {(editor.business_address || editor.gstin || editor.contact_email) && (
            <p className="iv-doc-addr">
              {[editor.business_address, editor.gstin && `GSTIN ${editor.gstin}`, editor.contact_email].filter(Boolean).join("\n")}
            </p>
          )}
        </div>
        <div className="iv-doc-id">
          <p className="iv-doc-k">Invoice</p>
          <p className="iv-doc-no">{inv.number}</p>
          <StatusBadge status={inv.status} />
        </div>
      </header>

      <dl className="iv-doc-meta">
        <div>
          <dt className="iv-doc-k">Billed to</dt>
          <dd>
            {client.name}
            {client.company && <span>{client.company}</span>}
            {client.email && <span>{client.email}</span>}
          </dd>
        </div>
        <div>
          <dt className="iv-doc-k">Issued</dt>
          <dd>{fmtDate(inv.issued_at)}</dd>
        </div>
        <div>
          <dt className="iv-doc-k">{inv.status === "paid" ? "Paid" : "Due"}</dt>
          <dd className={inv.status === "paid" ? "is-paid" : ""}>{inv.status === "paid" ? fmtDate(inv.paid_at) : fmtDate(inv.due_at)}</dd>
        </div>
      </dl>

      <table className="iv-lines">
        <thead>
          <tr>
            <th scope="col">Description</th>
            <th scope="col" className="is-amt">
              Amount
            </th>
          </tr>
        </thead>
        <tbody>
          {items.map((it) => (
            <tr key={it.id}>
              <td>{it.description}</td>
              <td className="is-amt tabular">{formatINR(it.amount_paise)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="iv-sum">
        {inv.tax_paise > 0 && (
          <>
            <div>
              <span>Subtotal</span>
              <span className="tabular">{formatINR(inv.subtotal_paise)}</span>
            </div>
            <div>
              <span>Tax</span>
              <span className="tabular">{formatINR(inv.tax_paise)}</span>
            </div>
          </>
        )}
        <div className="is-total">
          <span>Total</span>
          <span className="tabular">{formatINR(inv.total_paise)}</span>
        </div>
      </div>

      {inv.notes && <p className="iv-doc-notes">{inv.notes}</p>}
      {inv.status === "paid" && inv.razorpay_payment_id && <p className="iv-doc-ref">Payment ref {inv.razorpay_payment_id}</p>}
    </article>
  );
}

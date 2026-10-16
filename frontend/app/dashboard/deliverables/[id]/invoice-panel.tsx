import Link from "next/link";
import { ActionForm, Submit } from "@/components/action-form";
import { Section, fmtDate } from "@/components/ui";
import { State } from "@/components/desk/state";
import { Icon } from "@/components/icons/icon";
import { formatINR } from "@backend/domain/money";
import { requestNow } from "@/lib/time";
import type { Deliverable, Engagement, Invoice } from "@backend/db/types";
import { markPaidOffline, resendInvoice } from "../../invoices/actions";
import { invoiceDeliverable } from "../actions";

export type VideoInvoice = { amount_paise: number; invoices: Invoice };

/**
 * Invoice & payment for one video. Reads the same invoice rows (through
 * invoice_items) as the Invoices screen and uses its actions, so a change on
 * either screen shows on both. Payment states stay distinct: provider-paid
 * (Razorpay), recorded by the editor ("offline"), reported by the client, or
 * checkout started but not paid.
 */
export function InvoicePanel({ d, g, links }: { d: Deliverable; g: Engagement | null; links: VideoInvoice[] }) {
  const all = links.filter((l) => l.invoices).sort((a, b) => b.invoices.created_at.localeCompare(a.invoices.created_at));
  const live = all.filter((l) => l.invoices.status === "issued" || l.invoices.status === "paid");
  const past = all.filter((l) => l.invoices.status === "void" || l.invoices.status === "draft");
  const now = requestNow();
  const retainer = g?.billing_type === "retainer";
  const canCreate = d.status === "approved" && !d.unlocked_at && !retainer && d.price_paise > 0 && live.length === 0;

  let lead: string;
  if (d.unlocked_at) lead = retainer && !live.length ? "Unlocked under the retainer. Nothing to invoice." : "Paid and unlocked for your client.";
  else if (retainer) lead = d.awaiting_cycle ? "Approved. It unlocks when this month's retainer is paid." : d.status === "approved" ? "Approved under the retainer." : "Billed through the monthly retainer.";
  else if (d.status !== "approved") lead = "Invoice actions open when your client approves a cut. Approving never marks anything paid.";
  else if (live.length) lead = "Approved. It unlocks for your client when this invoice is paid.";
  else if (d.price_paise <= 0) lead = "Approved with no price, so there's nothing to invoice.";
  else lead = g?.billing_type === "open_tab" ? "Approved and not billed yet. Invoice it on its own here, or with other videos from the project." : "Approved, with no open invoice.";

  return (
    <Section title="Invoice & payment" icon="invoices">
      <p className="cl-inv-lead">{lead}</p>
      {live.length > 0 && (
        <ul className="cl-inv">
          {live.map(({ invoices: inv, amount_paise }) => {
            const late = inv.status === "issued" && !!inv.due_at && new Date(inv.due_at).getTime() < now;
            return (
              <li key={inv.id} className="cl-inv-row">
                <div className="cl-inv-h">
                  <Link href={`/dashboard/invoices/${inv.id}`} className="cl-inv-n num">
                    {inv.number}
                  </Link>
                  <State status={late ? "overdue" : inv.status} label={inv.status === "issued" ? (late ? "Overdue" : "Waiting for payment") : "Paid"} />
                  <span className="cl-inv-amt num">{formatINR(inv.total_paise)}</span>
                </div>
                <p className="cl-inv-m">
                  {amount_paise !== inv.total_paise && <>This video {formatINR(amount_paise)} · </>}
                  {inv.status === "paid"
                    ? `Paid ${fmtDate(inv.paid_at, true)}${inv.paid_via === "offline" ? ", recorded by you" : inv.paid_via ? `, via ${inv.paid_via[0].toUpperCase()}${inv.paid_via.slice(1)}` : ""}`
                    : inv.due_at
                      ? `${late ? "Was due" : "Due"} ${fmtDate(inv.due_at)}`
                      : `Issued ${fmtDate(inv.issued_at)}`}
                </p>
                {inv.status === "issued" && inv.client_reported_paid_at && (
                  <p className="note note-info cl-inv-claim">
                    <span>
                      Your client says they paid on {fmtDate(inv.client_reported_paid_at, true)}
                      {inv.client_payment_ref ? `, ref ${inv.client_payment_ref}` : ", without a reference"}. Check it reached you, then mark it paid.
                    </span>
                  </p>
                )}
                {inv.status === "issued" && !inv.client_reported_paid_at && inv.razorpay_order_id && <p className="cl-inv-m">Your client started checkout; it isn&apos;t paid yet.</p>}
                {inv.status === "issued" && (
                  <div className="cl-inv-acts">
                    <ActionForm action={markPaidOffline.bind(null, inv.id)} confirm="Mark as paid outside Dailie? Linked videos unlock for your client immediately." className="cl-inv-paid">
                      <label className="sr-only" htmlFor={`ref-${inv.id}`}>
                        Payment reference
                      </label>
                      <input id={`ref-${inv.id}`} name="note" defaultValue={inv.client_payment_ref ?? ""} placeholder="Reference (UPI ref, cheque no.)" className="input h-10 text-[13px]" />
                      <Submit variant={inv.client_reported_paid_at ? "primary" : "secondary"}>Mark as paid</Submit>
                    </ActionForm>
                    <ActionForm action={resendInvoice.bind(null, inv.id)}>
                      <Submit variant="quiet">
                        <Icon name="mail" size={14} /> Email to client
                      </Submit>
                    </ActionForm>
                    <Link href={`/dashboard/invoices/${inv.id}`} className="qbtn">
                      Open invoice <Icon name="arrow" size={14} />
                    </Link>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {canCreate && (
        <div className="cl-inv-new">
          <ActionForm action={invoiceDeliverable.bind(null, d.id)} confirm={`Create an invoice for ${formatINR(d.price_paise)} and email it to your client?`}>
            <Submit pendingLabel="Creating…">
              <Icon name="invoices" size={15} /> Create invoice for {formatINR(d.price_paise)}
            </Submit>
          </ActionForm>
          {g?.billing_type === "open_tab" && (
            <Link href={`/dashboard/engagements/${d.engagement_id}`} className="qbtn">
              Bill with other videos <Icon name="arrow" size={14} />
            </Link>
          )}
        </div>
      )}
      {past.length > 0 && (
        <p className="cl-inv-past">
          Earlier:{" "}
          {past.map(({ invoices: inv }, i) => (
            <span key={inv.id}>
              {i > 0 && ", "}
              <Link href={`/dashboard/invoices/${inv.id}`} className="link num">
                {inv.number}
              </Link>{" "}
              ({inv.status === "void" ? "voided" : "draft"})
            </span>
          ))}
        </p>
      )}
      {retainer && (
        <p className="cl-inv-past">
          <Link href={`/dashboard/engagements/${d.engagement_id}`} className="link">
            Retainer months and payments are on the project
          </Link>
          .
        </p>
      )}
    </Section>
  );
}

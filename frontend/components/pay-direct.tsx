import { ActionForm, Submit } from "@/components/action-form";
import { CopyButton } from "@/components/copy-button";
import { Icon } from "@/components/icons/icon";
import { UpiQr } from "@/components/upi-qr";
import { fmtDate } from "@/components/ui";
import { formatINR, paiseToRupeeDecimal } from "@backend/domain/money";
import { upiPayUri } from "@backend/domain/payout";
import type { ActionResult } from "@/components/action-form";
import type { PayoutDetails } from "@backend/db/types";

type Action = (prev: ActionResult, fd: FormData) => Promise<ActionResult>;

export type PayDirectProps = {
  editorName: string;
  editorEmail: string | null;
  invoiceNumber: string;
  amountPaise: number;
  dueAt: string | null;
  details: PayoutDetails | null;
  /** Signed link to the editor's own QR image, if they uploaded one. */
  ownQrUrl: string | null;
  reportedAt: string | null;
  reportedRef: string | null;
  /** The bound "I've paid" server action. */
  report: Action;
};

function CopyRow({ k, v, copy, mono = false }: { k: string; v: string; copy?: string; mono?: boolean }) {
  return (
    <div className="pt-copy">
      <dt>{k}</dt>
      <dd className={mono ? "is-mono" : ""}>{v}</dd>
      {copy !== undefined && <CopyButton value={copy} label="Copy" className="pt-copy-b" />}
    </div>
  );
}

/**
 * "Pay your editor": the client pays the editor directly by UPI or bank
 * transfer, then the editor marks the invoice paid (that's what unlocks). Shown
 * on an open invoice when the editor has no online checkout.
 */
export function PayDirect(p: PayDirectProps) {
  const first = p.editorName.split(" ")[0] || p.editorName;
  const d = p.details;
  const upi = d?.upi_id && d.upi_payee_name ? { id: d.upi_id, name: d.upi_payee_name } : null;
  const bank = d?.bank_account_number && d.bank_ifsc && d.bank_account_name ? d : null;
  const amount = formatINR(p.amountPaise);
  const uri = upi ? upiPayUri({ upiId: upi.id, payeeName: upi.name, amountPaise: p.amountPaise, note: `Invoice ${p.invoiceNumber}` }) : null;

  if (!upi && !bank) {
    return (
      <section className="card pt-paybox pt-direct" aria-labelledby="pt-direct-h">
        <p className="pt-paybox-k">Amount due{p.dueAt && ` by ${fmtDate(p.dueAt)}`}</p>
        <p className="pt-paybox-v tabular">{amount}</p>
        <h2 id="pt-direct-h" className="pt-direct-h">
          Ask {first} how to pay
        </h2>
        <p className="pt-direct-p">
          {p.editorName} hasn&apos;t added payment details here yet. Message them for their UPI ID or bank details. Once they confirm your payment, your files unlock on this page.
        </p>
        {p.editorEmail && (
          <a className="btn btn-secondary pt-direct-mail" href={`mailto:${p.editorEmail}?subject=${encodeURIComponent(`Paying invoice ${p.invoiceNumber}`)}`}>
            <Icon name="mail" size={15} /> Email {first}
          </a>
        )}
      </section>
    );
  }

  return (
    <section className="card pt-paybox pt-direct" aria-labelledby="pt-direct-h">
      <p className="pt-paybox-k">Amount due{p.dueAt && ` by ${fmtDate(p.dueAt)}`}</p>
      <p className="pt-paybox-v tabular">{amount}</p>
      <h2 id="pt-direct-h" className="pt-direct-h">
        Pay your editor
      </h2>
      <p className="pt-direct-p">Your money goes straight to {p.editorName}.</p>

      {upi && uri && (
        <div className="pt-direct-part">
          <a href={uri} className="btn btn-primary pt-upi-app">
            Pay {amount} with UPI app
          </a>
          <figure className="pt-qr">
            <div className="pt-qr-frame">
              <UpiQr value={uri} label={`UPI QR code to pay ${amount} to ${upi.name}`} />
            </div>
            <figcaption>Scan with any UPI app. The amount is already filled in. Your app shows the name the bank has for this UPI ID: check it&apos;s {upi.name} before you pay.</figcaption>
          </figure>
          <dl className="pt-copies">
            <CopyRow k="UPI ID" v={upi.id} copy={upi.id} mono />
            <CopyRow k="Name" v={upi.name} />
          </dl>
          {p.ownQrUrl && (
            <details className="pt-ownqr">
              <summary>
                <span>Use {first}&apos;s own QR instead</span>
                <Icon name="arrow" size={14} />
              </summary>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.ownQrUrl} alt={`${p.editorName}'s UPI QR code`} />
              <p>Enter {amount} yourself when you scan this one.</p>
            </details>
          )}
        </div>
      )}

      {bank && (
        <div className="pt-direct-part">
          <h3 className="pt-direct-sub">{upi ? "Or by bank transfer" : "Bank transfer"}</h3>
          <dl className="pt-copies">
            <CopyRow k="Account name" v={bank.bank_account_name!} copy={bank.bank_account_name!} />
            <CopyRow k="Account number" v={bank.bank_account_number!} copy={bank.bank_account_number!} mono />
            <CopyRow k="IFSC" v={bank.bank_ifsc!} copy={bank.bank_ifsc!} mono />
            {bank.bank_name && <CopyRow k="Bank" v={bank.bank_name} />}
            <CopyRow k="Amount" v={amount} copy={paiseToRupeeDecimal(p.amountPaise)} mono />
          </dl>
          <p className="pt-direct-note">Add {p.invoiceNumber} in the transfer&apos;s remarks.</p>
        </div>
      )}

      <p className="pt-paybox-s">
        <Icon name="unlock" size={15} />
        <span>After you pay, {first} confirms it and your files unlock.</span>
      </p>

      <div className="pt-reported">
        {p.reportedAt ? (
          <p className="pt-reported-done" role="status">
            <Icon name="check" size={15} weight={2.2} />
            <span>
              You told {first} you paid on {fmtDate(p.reportedAt)}
              {p.reportedRef && (
                <>
                  {" "}
                  (ref <span className="is-mono">{p.reportedRef}</span>)
                </>
              )}
              . They&apos;ll confirm soon.
            </span>
          </p>
        ) : (
          <p className="pt-reported-k">Already paid? Let {first} know.</p>
        )}
        <ActionForm action={p.report} className="pt-reported-f" resetOnSuccess>
          <label htmlFor="pt-ref" className="sr-only">
            UPI reference or UTR (optional)
          </label>
          <input id="pt-ref" name="ref" maxLength={100} placeholder="UPI ref or UTR (optional)" className="input h-10 font-mono text-[13px]" autoComplete="off" spellCheck={false} />
          <Submit variant="secondary" className="w-full">
            {p.reportedAt ? "Update reference" : "I've paid"}
          </Submit>
        </ActionForm>
      </div>
    </section>
  );
}

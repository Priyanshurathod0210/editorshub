import { ActionForm, Submit } from "@/components/action-form";
import { FileUpload } from "@/components/file-upload";
import { Field, Section, StatusBadge } from "@/components/ui";
import type { PayoutDetails } from "@backend/db/types";
import { savePayout } from "./actions";

/**
 * "Getting paid": the editor's UPI ID, their own QR image and bank account.
 * Clients see these on every open invoice when the editor has no online
 * checkout (the beta default), pay directly, and the editor marks it paid.
 */
export function PayoutSection({ payout, qrUrl, displayName }: { payout: PayoutDetails | null; qrUrl: string | null; displayName: string }) {
  return (
  <Section
    id="getting-paid"
    title="Getting paid"
    icon="rupee"
    description="Clients pay you directly by UPI or bank transfer. When the money reaches you, open the invoice and press Mark as paid. That unlocks their files."
    actions={payout ? <StatusBadge status="active" label="Shown to clients" /> : <StatusBadge status="draft" label="Not set up" />}
  >
    {!payout && <p className="note note-info mb-5">Add a UPI ID, a bank account, or both. Until you do, clients see a message asking them to check with you how to pay.</p>}
    <ActionForm action={savePayout} className="st-payout">
      <fieldset className="st-payout-g">
        <legend>UPI</legend>
        <p className="st-payout-s">The quickest way. Every invoice gets a QR code with the exact amount filled in, and on phones a button that opens the client&apos;s UPI app.</p>
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <Field label="UPI ID" name="upi_id" hint="Copy it from your UPI app (GPay, PhonePe, Paytm) under your profile, letter for letter. It looks like yourname@okicici. Before you share an invoice, scan your own QR: your UPI app should show your name. If it shows someone else's, this ID belongs to them, so fix it here.">
            <input id="upi_id" name="upi_id" defaultValue={payout?.upi_id ?? ""} placeholder="yourname@okicici" className="input font-mono text-[13px]" autoComplete="off" autoCapitalize="none" spellCheck={false} inputMode="email" />
          </Field>
          <Field label="Name on your UPI account" name="upi_payee_name" hint="Shown on your invoice page next to the QR, exactly as you type it. When a client scans, their UPI app shows the name your bank has for this UPI ID instead, so use the same name.">
            <input id="upi_payee_name" name="upi_payee_name" defaultValue={payout?.upi_payee_name ?? ""} placeholder={displayName} maxLength={60} className="input" />
          </Field>
          <div className="md:col-span-2">
            <p className="label" id="qr-l">
              Your own QR code <span className="font-normal text-muted">(optional)</span>
            </p>
            <div className="st-payout-qr">
              {qrUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={qrUrl} alt="Your current QR code" className="st-payout-qr-now" />
              )}
              <div className="min-w-0 flex-1" aria-labelledby="qr-l">
                <FileUpload purpose="payout-qr" name="upi_qr_path" usePath defaultValue={payout?.upi_qr_path} accept="image/png,image/jpeg,image/webp" label="Upload QR" emptyHint="A screenshot of the QR in your UPI app" />
              </div>
            </div>
            <p className="hint">Some clients like scanning the QR they already know. We show it next to the one we make. Only clients with a link to your invoice can see it.</p>
          </div>
        </div>
      </fieldset>
      <fieldset className="st-payout-g">
        <legend>Bank transfer</legend>
        <p className="st-payout-s">For clients who pay by NEFT, IMPS or RTGS. Copy these from your passbook or banking app, so nothing goes to the wrong account.</p>
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <Field label="Account holder's name" name="bank_account_name" hint="Exactly as your bank has it.">
            <input id="bank_account_name" name="bank_account_name" defaultValue={payout?.bank_account_name ?? ""} maxLength={60} className="input" />
          </Field>
          <Field label="Bank name" name="bank_name" hint="Optional, e.g. HDFC Bank.">
            <input id="bank_name" name="bank_name" defaultValue={payout?.bank_name ?? ""} maxLength={60} className="input" />
          </Field>
          <Field label="Account number" name="bank_account_number" hint="9 to 18 digits.">
            <input id="bank_account_number" name="bank_account_number" defaultValue={payout?.bank_account_number ?? ""} inputMode="numeric" autoComplete="off" className="input font-mono text-[13px] tabular" />
          </Field>
          <Field label="Account number again" name="bank_account_number_again" hint="Just to be sure there's no typo.">
            <input id="bank_account_number_again" name="bank_account_number_again" defaultValue={payout?.bank_account_number ?? ""} inputMode="numeric" autoComplete="off" className="input font-mono text-[13px] tabular" />
          </Field>
          <Field label="IFSC" name="bank_ifsc" hint="11 characters, like HDFC0001234. It's on your cheque book.">
            <input id="bank_ifsc" name="bank_ifsc" defaultValue={payout?.bank_ifsc ?? ""} placeholder="HDFC0001234" maxLength={11} autoCapitalize="characters" spellCheck={false} className="input font-mono text-[13px] uppercase" />
          </Field>
        </div>
      </fieldset>
      <div className="dash-actions">
        <Submit>Save payment details</Submit>
      </div>
    </ActionForm>
  </Section>
  );
}

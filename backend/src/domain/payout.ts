import { paiseToRupeeDecimal } from "./money";
import { QR_MAX_BYTES } from "./qr";

/**
 * How an editor gets paid directly: their UPI ID (with an optional QR image
 * of their own) and their bank account. Pure rules shared by the settings
 * form, the client portal and the tests. Nothing here touches money state:
 * the editor still marks the invoice paid, which runs mark_invoice_paid.
 */

export type PayoutInput = {
  upiId: string;
  payeeName: string;
  bankAccountName: string;
  bankAccountNumber: string;
  bankAccountNumberAgain?: string;
  bankIfsc: string;
  bankName: string;
};

export type PayoutValues = {
  upi_id: string | null;
  upi_payee_name: string | null;
  bank_account_name: string | null;
  bank_account_number: string | null;
  bank_ifsc: string | null;
  bank_name: string | null;
};

// name@handle: the part before @ is letters, digits, dots, dashes or
// underscores (a phone number is fine); the handle is the app or bank, e.g.
// okicici, ybl, paytm. Same rule as the check constraint in 0007.
export const UPI_ID = /^[a-z0-9][a-z0-9._-]{0,63}@[a-z][a-z0-9]{1,31}$/;
export const IFSC = /^[A-Z]{4}0[A-Z0-9]{6}$/;
export const ACCOUNT_NUMBER = /^[0-9]{9,18}$/;
export const NAME_MAX = 60;

export function normaliseUpiId(s: string) {
  return s.trim().toLowerCase();
}

export function normaliseIfsc(s: string) {
  return s.replace(/\s+/g, "").toUpperCase();
}

/** People type account numbers with spaces or dashes; keep the digits. */
export function normaliseAccountNumber(s: string) {
  return s.replace(/[\s-]+/g, "");
}

/** A person's or business's name: printable, single-spaced, not too long. */
function cleanName(s: string) {
  return s.replace(/[\u0000-\u001f\u007f]/g, "").replace(/\s+/g, " ").trim();
}

/**
 * Checks and tidies the "Getting paid" form. Either part may be left empty,
 * but a part that's started must be complete. Throws an Error whose message
 * is written for the editor.
 */
export function parsePayout(input: PayoutInput): PayoutValues {
  const upiId = normaliseUpiId(input.upiId);
  const payee = cleanName(input.payeeName);
  const holder = cleanName(input.bankAccountName);
  const number = normaliseAccountNumber(input.bankAccountNumber);
  const again = input.bankAccountNumberAgain === undefined ? number : normaliseAccountNumber(input.bankAccountNumberAgain);
  const ifsc = normaliseIfsc(input.bankIfsc);
  const bank = cleanName(input.bankName);

  if (upiId && !UPI_ID.test(upiId)) {
    throw new Error("That UPI ID doesn't look right. It should look like yourname@okicici or 9876543210@ybl. You can find it in your UPI app's profile.");
  }
  if (upiId && !payee) throw new Error("Add the name that shows in your UPI app, so clients know they're paying the right person.");
  if (!upiId && payee) throw new Error("Add your UPI ID too, or clear the name.");
  if (payee.length > NAME_MAX) throw new Error(`Keep the name under ${NAME_MAX} characters.`);

  const anyBank = Boolean(holder || number || ifsc || bank);
  if (anyBank) {
    if (!holder) throw new Error("Add the account holder's name, exactly as the bank has it.");
    if (holder.length > NAME_MAX) throw new Error(`Keep the account holder's name under ${NAME_MAX} characters.`);
    if (!ACCOUNT_NUMBER.test(number)) throw new Error("Account numbers are 9 to 18 digits. Check it against your passbook or banking app.");
    if (number !== again) throw new Error("The two account numbers don't match. Type it once more.");
    if (!IFSC.test(ifsc)) throw new Error("That IFSC doesn't look right. It's 11 characters, like HDFC0001234 (the fifth is always a zero). It's on your cheque book or passbook.");
    if (bank.length > NAME_MAX) throw new Error(`Keep the bank name under ${NAME_MAX} characters.`);
  }

  return {
    upi_id: upiId || null,
    upi_payee_name: upiId ? payee : null,
    bank_account_name: anyBank ? holder : null,
    bank_account_number: anyBank ? number : null,
    bank_ifsc: anyBank ? ifsc : null,
    bank_name: anyBank ? bank || null : null,
  };
}

/** Where an editor's own QR image may live (private, under masters/). */
export function isPayoutQrPath(editorId: string, path: string) {
  const re = /^[0-9a-f-]{36}\/payout\/[0-9a-f-]{36}\.(png|jpe?g|webp)$/;
  return re.test(path) && path.startsWith(`${editorId}/payout/`);
}

// Query values: keep letters, digits and a few safe marks; encode the rest.
function q(s: string) {
  return encodeURIComponent(s).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
}

/**
 * The UPI deep link (NPCI's upi://pay) for one invoice, with the amount
 * filled in. Phones open it in a UPI app; the same text goes in the QR.
 * Long payee names and notes are shortened so it always fits one QR code.
 */
export function upiPayUri(o: { upiId: string; payeeName: string; amountPaise: number; note: string }) {
  const build = (pn: string, tn: string) =>
    `upi://pay?pa=${o.upiId}&pn=${q(pn)}&am=${paiseToRupeeDecimal(o.amountPaise)}&tn=${q(tn)}&cu=INR`;
  if (!UPI_ID.test(o.upiId)) throw new Error("Bad UPI ID.");
  let pn = o.payeeName.trim();
  let tn = o.note.trim().slice(0, 50);
  const bytes = (s: string) => new TextEncoder().encode(s).length;
  while (bytes(build(pn, tn)) > QR_MAX_BYTES && pn.length > 1) pn = pn.slice(0, -1).trimEnd();
  while (bytes(build(pn, tn)) > QR_MAX_BYTES && tn.length > 1) tn = tn.slice(0, -1).trimEnd();
  return build(pn, tn);
}

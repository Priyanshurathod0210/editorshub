import "server-only";
import { createAdminClient } from "../db/admin";
import { storage } from "../storage";
import type { PayoutDetails } from "../db/types";

/**
 * Reading an editor's direct payment details (UPI, QR image, bank) with the
 * service role. Callers have already authorised the request: the editor's own
 * session, or a resolved portal token whose editor this is.
 */
export async function payoutDetails(editorId: string): Promise<PayoutDetails | null> {
  const { data, error } = await createAdminClient().from("editor_payout_details").select("*").eq("editor_id", editorId).maybeSingle<PayoutDetails>();
  if (error) throw new Error(error.message);
  return data;
}

/** A one-hour link to the editor's own QR image, or null when there isn't one. */
export async function payoutQrUrl(d: Pick<PayoutDetails, "upi_qr_path"> | null) {
  if (!d?.upi_qr_path) return null;
  try {
    return await storage().signedGetUrl("masters", d.upi_qr_path, 60 * 60);
  } catch {
    return null;
  }
}

export function hasUpi(d: PayoutDetails | null): d is PayoutDetails & { upi_id: string; upi_payee_name: string } {
  return Boolean(d?.upi_id && d.upi_payee_name);
}

export function hasBank(d: PayoutDetails | null): d is PayoutDetails & { bank_account_name: string; bank_account_number: string; bank_ifsc: string } {
  return Boolean(d?.bank_account_number && d.bank_ifsc && d.bank_account_name);
}

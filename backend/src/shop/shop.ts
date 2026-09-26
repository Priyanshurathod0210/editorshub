import "server-only";
import { createAdminClient, rpc } from "../db/admin";
import { hashToken, newToken } from "../security/crypto";
import { sendMail } from "../notifications/email";
import { notifyEditor } from "../notifications/notify";
import { formatINR } from "../domain/money";
import { env } from "../config/env";

/** Buyer download links: 7 days, 5 downloads, then ask the editor. */
export const SHOP_LINK_DAYS = 7;

/** Mark a shop order paid (idempotent) and email the buyer their download link. */
export async function fulfilShopOrder(orderId: string, paymentId: string, amount: number) {
  const token = newToken();
  const expires = new Date(Date.now() + SHOP_LINK_DAYS * 86400000).toISOString();
  const r = await rpc<{ already_paid: boolean }>("mark_order_paid", {
    p_order: orderId,
    p_payment_id: paymentId,
    p_amount_paise: amount,
    p_token_hash: hashToken(token),
    p_expires: expires,
  });
  if (r.already_paid) return { already: true as const };
  const admin = createAdminClient();
  const { data: o } = await admin.from("orders").select("*, products(title), editors(display_name, contact_email)").eq("id", orderId).single();
  const url = `${env.appUrl()}/o/${token}`;
  await Promise.allSettled([
    sendMail({
      to: o.buyer_email,
      replyTo: o.editors?.contact_email ?? undefined,
      subject: `Your download: ${o.products?.title}`,
      heading: `Thanks for buying ${o.products?.title}`,
      lines: [`Your download link works ${o.max_downloads} times over the next ${SHOP_LINK_DAYS} days.`, `Sold by ${o.editors?.display_name}.`],
      cta: { label: "Download", url },
    }),
    notifyEditor(o.editor_id, `Shop sale: ${o.products?.title} (${formatINR(amount)})`, [`${o.buyer_email} bought ${o.products?.title}.`], "/dashboard/shop"),
  ]);
  return { already: false as const, url };
}

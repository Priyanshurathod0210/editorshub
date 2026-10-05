import Link from "next/link";
import { notFound } from "next/navigation";
import { portalInvoice, requirePortal } from "@backend/delivery/portal";
import { createAdminClient } from "@backend/db/admin";
import { formatINR } from "@backend/domain/money";
import { InvoiceView } from "@/components/invoice-view";
import { PayButton } from "@/components/pay-button";
import { env } from "@backend/config/env";
import { PrintButton } from "@/components/print-button";
import { Icon } from "@/components/icons/icon";
import { fmtDate } from "@/components/ui";
import type { Invoice, InvoiceItem } from "@backend/db/types";

export default async function PortalInvoice({ params }: PageProps<"/c/[token]/invoices/[id]">) {
  const { token, id } = await params;
  const s = await requirePortal(token);
  const inv = (await portalInvoice(s, id)) as Invoice | null;
  if (!inv || inv.status === "draft" || inv.status === "void") notFound();
  const { data: items } = await createAdminClient().from("invoice_items").select("*").eq("invoice_id", inv.id).order("created_at");

  return (
    <>
      <Link href={`/c/${token}`} className="pt-back">
        <Icon name="arrow" size={15} /> All projects
      </Link>
      <div className="pt-inv">
        <aside className="pt-pay-rail" aria-label="Payment">
          {inv.status === "issued" ? (
            <section className="card pt-paybox">
              <p className="pt-paybox-k">Amount due{inv.due_at && ` by ${fmtDate(inv.due_at)}`}</p>
              <p className="pt-paybox-v tabular">{formatINR(inv.total_paise)}</p>
              <PayButton
                label={`Pay ${formatINR(inv.total_paise)}`}
                orderEndpoint="/api/pay/order"
                verifyEndpoint="/api/pay/verify"
                simulateEndpoint={env.simulatorEnabled() ? "/api/pay/simulate" : undefined}
                body={{ token, invoiceId: inv.id }}
              />
              <p className="pt-paybox-s">
                <Icon name="shield" size={15} />
                <span>UPI, cards and netbanking via Razorpay. Paid straight to {s.editor.display_name}. Files unlock the moment payment is confirmed.</span>
              </p>
            </section>
          ) : (
            <section className="card pt-paid-box">
              <p>
                <Icon name="approve" size={18} /> Paid. Thank you.
              </p>
              <p>Received {fmtDate(inv.paid_at)}. Your files are ready.</p>
              <Link href={`/c/${token}`} className="btn btn-secondary">
                Go to your downloads
              </Link>
            </section>
          )}
          <PrintButton />
        </aside>
        <InvoiceView inv={inv} items={(items ?? []) as InvoiceItem[]} editor={s.editor} client={s.client} />
      </div>
    </>
  );
}

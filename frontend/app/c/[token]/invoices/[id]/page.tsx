import Link from "next/link";
import { notFound } from "next/navigation";
import { portalInvoice, requirePortal } from "@backend/delivery/portal";
import { createAdminClient } from "@backend/db/admin";
import { formatINR } from "@backend/domain/money";
import { InvoiceView } from "@/components/invoice-view";
import { PayButton } from "@/components/pay-button";
import { env } from "@backend/config/env";
import { PrintButton } from "@/components/print-button";
import type { Invoice, InvoiceItem } from "@backend/db/types";

export default async function PortalInvoice({ params }: PageProps<"/c/[token]/invoices/[id]">) {
  const { token, id } = await params;
  const s = await requirePortal(token);
  const inv = (await portalInvoice(s, id)) as Invoice | null;
  if (!inv || inv.status === "draft" || inv.status === "void") notFound();
  const { data: items } = await createAdminClient().from("invoice_items").select("*").eq("invoice_id", inv.id).order("created_at");

  return (
    <div className="mx-auto max-w-3xl">
      <Link href={`/c/${token}`} className="text-[13px] text-body hover:text-ink">
        ← All projects
      </Link>
      <div className="mt-4 grid gap-6 md:grid-cols-[1fr_260px]">
        <InvoiceView inv={inv} items={(items ?? []) as InvoiceItem[]} editor={s.editor} client={s.client} />
        <aside className="space-y-3 print:hidden">
          {inv.status === "issued" ? (
            <>
              <PayButton
                label={`Pay ${formatINR(inv.total_paise)}`}
                orderEndpoint="/api/pay/order"
                verifyEndpoint="/api/pay/verify"
                simulateEndpoint={env.simulatorEnabled() ? "/api/pay/simulate" : undefined}
                body={{ token, invoiceId: inv.id }}
              />
              <p className="text-[12px] text-body">UPI, cards and netbanking via Razorpay. Files unlock the moment payment is confirmed.</p>
            </>
          ) : (
            <div className="card p-4 text-[14px]">
              <p className="font-semibold text-success">Paid. Thank you.</p>
              <Link href={`/c/${token}`} className="link mt-2 inline-block">
                Go to your downloads
              </Link>
            </div>
          )}
          <PrintButton />
        </aside>
      </div>
    </div>
  );
}


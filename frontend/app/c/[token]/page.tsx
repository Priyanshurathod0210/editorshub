import Link from "next/link";
import { requirePortal } from "@backend/delivery/portal";
import { createAdminClient } from "@backend/db/admin";
import { formatINR } from "@backend/domain/money";
import { ActionForm, Submit } from "@/components/action-form";
import { StatusBadge, billingLabel, fmtDate } from "@/components/ui";
import { CONSENT_POINTS } from "@backend/domain/consent";
import type { Deliverable, Engagement, Invoice, RetainerCycle } from "@backend/db/types";
import { acceptConsent } from "./actions";
import { requestNow } from "@/lib/time";

export default async function PortalHome({ params }: PageProps<"/c/[token]">) {
  const { token } = await params;
  const s = await requirePortal(token);
  const admin = createAdminClient();
  const [{ data: eng }, { data: dels }, { data: invs }, { data: cycles }] = await Promise.all([
    admin.from("engagements").select("*").eq("client_id", s.client.id).order("created_at", { ascending: false }),
    admin.from("deliverables").select("*").eq("client_id", s.client.id).order("created_at", { ascending: false }),
    admin.from("invoices").select("*").eq("client_id", s.client.id).in("status", ["issued", "paid"]).order("created_at", { ascending: false }),
    admin.from("retainer_cycles").select("*").eq("editor_id", s.editor.id).eq("status", "paid"),
  ]);
  const engagements = (eng ?? []) as Engagement[];
  const deliverables = (dels ?? []) as Deliverable[];
  const invoices = (invs ?? []) as Invoice[];
  const open = invoices.filter((i) => i.status === "issued");
  const needsConsent = engagements.filter((g) => g.billing_type === "open_tab" && !g.consent_accepted_at && g.status !== "cancelled");
  const now = requestNow();
  const toReview = deliverables.filter((d) => d.status === "in_review").length;

  function clientState(d: Deliverable) {
    if (d.unlocked_at) return <StatusBadge status="unlocked" label="Ready to download" />;
    if (d.status === "approved") return <StatusBadge status="waiting" label={d.awaiting_cycle ? "Unlocks when month is paid" : "Unlocks when paid"} />;
    if (d.status === "in_review") return <StatusBadge status="in_review" label="Ready for review" />;
    if (d.status === "changes_requested") return <StatusBadge status="changes_requested" label="Being revised" />;
    return <StatusBadge status="draft" label="In progress" />;
  }

  return (
    <>
      <div className="mb-8">
        <h1 className="display-lg">Hi {s.client.name.split(" ")[0]}</h1>
        <p className="mt-2 text-[15px] text-body">
          {toReview > 0 ? `${toReview} ${toReview === 1 ? "cut is" : "cuts are"} waiting for your review.` : "Everything from " + s.editor.display_name + " lives here."}
          {open.length > 0 && ` ${open.length} open ${open.length === 1 ? "invoice" : "invoices"}.`}
        </p>
      </div>

      {needsConsent.map((g) => (
        <div key={g.id} className="card mb-6 border-ink p-6">
          <p className="caption-upper text-body">Before we start · {g.title}</p>
          <p className="display-sm mt-2">How this project works</p>
          <ul className="mt-4 space-y-2 text-[14px] text-body">
            {CONSENT_POINTS.map((p) => (
              <li key={p} className="flex gap-2">
                <span className="text-ink">—</span>
                {p}
              </li>
            ))}
          </ul>
          <ActionForm action={acceptConsent.bind(null, token, g.id)} className="mt-5">
            <label className="flex items-start gap-3 text-[14px]">
              <input type="checkbox" name="agree" required className="mt-0.5 h-4 w-4 accent-black" />I understand and want to continue.
            </label>
            <div className="mt-4">
              <Submit>Continue</Submit>
            </div>
          </ActionForm>
        </div>
      ))}

      {open.length > 0 && (
        <section className="card-dark mb-8 p-6">
          <p className="caption-upper text-on-dark-soft">To pay</p>
          <ul className="mt-3 divide-y divide-white/10">
            {open.map((i) => (
              <li key={i.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <p className="font-mono text-[13px]">{i.number}</p>
                  <p className="text-[13px] text-on-dark-soft">Due {fmtDate(i.due_at)}</p>
                </div>
                <div className="flex items-center gap-4">
                  <span className="text-[18px] font-semibold">{formatINR(i.total_paise)}</span>
                  <Link href={`/c/${token}/invoices/${i.id}`} className="btn bg-white text-ink hover:bg-canvas-soft">
                    View and pay
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="space-y-6">
        {engagements
          .filter((g) => !needsConsent.includes(g))
          .map((g) => {
            const ds = deliverables.filter((d) => d.engagement_id === g.id);
            const cycle = (cycles as RetainerCycle[] | null)?.find((c) => c.engagement_id === g.id && new Date(c.period_start).getTime() <= now && new Date(c.period_end).getTime() > now);
            return (
              <section key={g.id} className="card">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline px-6 py-4">
                  <div>
                    <h2 className="text-[16px] font-semibold">{g.title}</h2>
                    <p className="text-[13px] text-body">
                      {billingLabel(g.billing_type)}
                      {g.billing_type === "retainer" && ` · ${formatINR(g.retainer_amount_paise)}/month`}
                      {g.billing_type === "retainer" && cycle && ` · ${cycle.slots_allowed == null ? `${cycle.slots_used} delivered this month` : `${cycle.slots_used} of ${cycle.slots_allowed} used this month`}`}
                      {g.billing_type === "retainer" && !cycle && g.status !== "cancelled" && " · this month isn't paid yet"}
                    </p>
                  </div>
                  {g.status !== "active" && <StatusBadge status={g.status} />}
                </div>
                {ds.length === 0 ? (
                  <p className="px-6 py-5 text-[14px] text-body">Nothing shared yet.</p>
                ) : (
                  <ul className="divide-y divide-hairline">
                    {ds.map((d) => {
                      const clickable = d.current_version_id && d.status !== "draft";
                      return (
                        <li key={d.id} className="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
                          <div className="min-w-0">
                            {clickable ? (
                              <Link href={`/c/${token}/d/${d.id}`} className="font-medium hover:underline">
                                {d.title}
                              </Link>
                            ) : (
                              <span className="font-medium">{d.title}</span>
                            )}
                            <p className="text-[13px] text-body">{g.billing_type === "retainer" && !d.price_paise ? "Included in retainer" : formatINR(d.price_paise)}</p>
                          </div>
                          <div className="flex items-center gap-3">
                            {clientState(d)}
                            {d.unlocked_at && (
                              <a href={`/c/${token}/download/${d.id}`} className="btn btn-primary btn-sm">
                                Download
                              </a>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
            );
          })}
      </div>

      {invoices.some((i) => i.status === "paid") && (
        <section className="mt-8">
          <h2 className="caption-upper mb-3 text-body">Paid invoices</h2>
          <div className="card">
            <table className="table">
              <tbody>
                {invoices
                  .filter((i) => i.status === "paid")
                  .map((i) => (
                    <tr key={i.id}>
                      <td>
                        <Link href={`/c/${token}/invoices/${i.id}`} className="font-mono text-[13px] hover:underline">
                          {i.number}
                        </Link>
                      </td>
                      <td className="text-body">Paid {fmtDate(i.paid_at)}</td>
                      <td className="text-right font-medium">{formatINR(i.total_paise)}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </>
  );
}

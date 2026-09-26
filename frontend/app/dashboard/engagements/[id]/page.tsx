import Link from "next/link";
import { notFound } from "next/navigation";
import { requireEditor } from "@/server/auth";
import { ActionForm, Submit } from "@/components/action-form";
import { EmptyState, Field, PageHeader, Section, StatusBadge, billingLabel, fmtDate } from "@/components/ui";
import { formatINR } from "@backend/domain/money";
import { requestNow } from "@/lib/time";
import type { Client, Deliverable, Engagement, Invoice, RetainerCycle } from "@backend/db/types";
import {
  cancelRetainerAction, createBatchInvoice, createDeliverable, issueRetainerInvoice,
  recordOfflineRetainerPayment, startAutopay, updateEngagement,
} from "../actions";

export default async function EngagementPage({ params }: PageProps<"/dashboard/engagements/[id]">) {
  const { id } = await params;
  const { supabase, editor } = await requireEditor();
  const { data: g } = await supabase.from("engagements").select("*").eq("id", id).maybeSingle<Engagement>();
  if (!g) notFound();
  const [{ data: client }, { data: delivs }, { data: cycles }, { data: items }] = await Promise.all([
    supabase.from("clients").select("*").eq("id", g.client_id).single<Client>(),
    supabase.from("deliverables").select("*").eq("engagement_id", id).order("created_at", { ascending: false }),
    supabase.from("retainer_cycles").select("*").eq("engagement_id", id).order("period_start", { ascending: false }).limit(12),
    supabase.from("invoice_items").select("deliverable_id, invoices(id, number, status)").not("deliverable_id", "is", null),
  ]);
  const deliverables = (delivs ?? []) as Deliverable[];
  const openInvoice = new Map<string, Pick<Invoice, "id" | "number" | "status">>();
  for (const it of (items ?? []) as unknown as { deliverable_id: string; invoices: Pick<Invoice, "id" | "number" | "status"> }[]) {
    if (it.invoices && it.invoices.status !== "void") openInvoice.set(it.deliverable_id, it.invoices);
  }
  const cycleList = (cycles ?? []) as RetainerCycle[];
  const now = requestNow();
  const current = cycleList.find((c) => c.status === "paid" && new Date(c.period_start).getTime() <= now && new Date(c.period_end).getTime() > now);
  const billable = deliverables.filter((d) => !d.unlocked_at && !openInvoice.has(d.id));

  function lockState(d: Deliverable) {
    if (d.unlocked_at) return <StatusBadge status="unlocked" label={d.unlock_reason === "retainer" ? "Unlocked · retainer" : "Unlocked"} />;
    const inv = openInvoice.get(d.id);
    if (inv) return <Link href={`/dashboard/invoices/${inv.id}`}><StatusBadge status="issued" label={`On ${inv.number}`} /></Link>;
    if (d.awaiting_cycle) return <StatusBadge status="waiting" label="Waiting for paid month" />;
    return <StatusBadge status="locked" label="Locked" />;
  }

  const table = (selectable: boolean) => (
    <div className="overflow-x-auto">
      <table className="table">
        <thead>
          <tr>
            {selectable && <th className="w-8" />}
            <th>Video</th>
            <th>Review</th>
            <th>Files</th>
            <th className="text-right">Price</th>
          </tr>
        </thead>
        <tbody>
          {deliverables.map((d) => (
            <tr key={d.id}>
              {selectable && (
                <td>{billable.includes(d) && <input type="checkbox" name="d" value={d.id} defaultChecked={d.status === "approved"} className="h-4 w-4 accent-black" aria-label={`Bill ${d.title}`} />}</td>
              )}
              <td>
                <Link href={`/dashboard/deliverables/${d.id}`} className="font-medium hover:underline">
                  {d.title}
                </Link>
                <p className="text-[12px] text-body">Added {fmtDate(d.created_at)}</p>
              </td>
              <td>
                <StatusBadge status={d.status} />
              </td>
              <td>{lockState(d)}</td>
              <td className="text-right">{g.billing_type === "retainer" && !d.price_paise ? <span className="text-body">Included</span> : formatINR(d.price_paise)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  return (
    <>
      <PageHeader
        title={g.title}
        description={
          <>
            <Link href={`/dashboard/clients/${g.client_id}`} className="link">
              {client?.name}
            </Link>{" "}
            · {billingLabel(g.billing_type)}
            {g.billing_type === "open_tab" && (g.consent_accepted_at ? ` · client accepted terms ${fmtDate(g.consent_accepted_at)}` : " · client hasn't accepted terms yet")}
          </>
        }
        back={{ href: `/dashboard/clients/${g.client_id}`, label: client?.name ?? "Client" }}
        actions={<StatusBadge status={g.status} />}
      />

      {g.billing_type === "retainer" && (
        <Section title="Retainer" description={`${formatINR(g.retainer_amount_paise)} a month${g.slots_per_cycle ? `, ${g.slots_per_cycle} videos` : ", no video limit"}.`}>
          <div className="grid gap-4 md:grid-cols-3">
            <div className="rounded-[12px] bg-canvas-soft p-4">
              <p className="caption-upper text-body">This month</p>
              {current ? (
                <>
                  <p className="display-sm mt-2">
                    {current.slots_allowed == null ? `${current.slots_used} used` : `${current.slots_used} / ${current.slots_allowed}`}
                  </p>
                  <p className="text-[13px] text-body">
                    {fmtDate(current.period_start)} to {fmtDate(current.period_end)}
                    {current.carried_over > 0 && ` · ${current.carried_over} carried over`}
                  </p>
                </>
              ) : (
                <p className="mt-2 text-[14px] text-warning">No paid month right now. Approved videos wait until one is paid.</p>
              )}
            </div>
            <div className="rounded-[12px] bg-canvas-soft p-4">
              <p className="caption-upper text-body">Autopay</p>
              <p className="mt-2 text-[14px]">{g.razorpay_subscription_id ? <StatusBadge status={g.subscription_status ?? "created"} /> : "Not set up"}</p>
              {g.razorpay_subscription_id && <p className="mt-1 font-mono text-[12px] text-body">{g.razorpay_subscription_id}</p>}
            </div>
            <div className="rounded-[12px] bg-canvas-soft p-4">
              <p className="caption-upper text-body">Policies</p>
              <p className="mt-2 text-[13px] text-body">
                Over limit: {(g.overage_policy ?? editor.default_overage_policy) === "hard_cap" ? "wait for next month" : "top-up invoice"}
                <br />
                Unused: {{ expire: "expire at month end", rollover: "roll over one month", unlimited: "not a quota" }[g.rollover_policy ?? editor.default_rollover_policy]}
                <br />
                On cancel: {(g.cancel_policy ?? editor.default_cancel_policy) === "lock_immediately" ? "stop unlocking now" : "finish the paid month"}
              </p>
            </div>
          </div>
          {g.status !== "cancelled" && (
            <div className="mt-5 flex flex-wrap gap-3">
              {!g.razorpay_subscription_id && (
                <ActionForm action={startAutopay.bind(null, g.id)}>
                  <Submit>Set up autopay</Submit>
                </ActionForm>
              )}
              <ActionForm action={issueRetainerInvoice.bind(null, g.id)}>
                <Submit variant="secondary">Invoice next month</Submit>
              </ActionForm>
              <ActionForm action={recordOfflineRetainerPayment.bind(null, g.id)} confirm="Record a month as paid outside the platform (bank transfer, cash)?">
                <Submit variant="secondary">Record offline payment</Submit>
              </ActionForm>
              <ActionForm action={cancelRetainerAction.bind(null, g.id)} confirm="Cancel this retainer? Autopay stops immediately." className="flex items-center gap-2">
                <select name="mode" className="input h-10 w-48" defaultValue="">
                  <option value="">Use policy</option>
                  <option value="finish_cycle">Finish paid month</option>
                  <option value="lock_immediately">Stop unlocking now</option>
                </select>
                <Submit variant="danger">Cancel retainer</Submit>
              </ActionForm>
            </div>
          )}
          {cycleList.length > 0 && (
            <details className="mt-5">
              <summary className="cursor-pointer text-[14px] font-medium">History</summary>
              <table className="table mt-2">
                <tbody>
                  {cycleList.map((c) => (
                    <tr key={c.id}>
                      <td>
                        {fmtDate(c.period_start)} to {fmtDate(c.period_end)}
                      </td>
                      <td>{c.slots_allowed == null ? `${c.slots_used} used` : `${c.slots_used}/${c.slots_allowed}`}</td>
                      <td>
                        <StatusBadge status={c.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>
          )}
        </Section>
      )}

      <Section
        title="Videos"
        description={
          g.billing_type === "open_tab"
            ? "Tick the videos to bill, then send one invoice. They all unlock together when it's paid."
            : g.billing_type === "one_time"
              ? "When the client approves a cut, its invoice is issued automatically."
              : "Approved videos unlock straight away while the month is paid."
        }
      >
        {deliverables.length === 0 ? (
          <EmptyState title="No videos yet" body="Add a video, upload your cut, and your client can review it from their link." />
        ) : g.billing_type === "open_tab" ? (
          <ActionForm action={createBatchInvoice.bind(null, g.id)}>
            {table(true)}
            {billable.length > 0 && (
              <div className="mt-4 flex flex-wrap items-end gap-3">
                <input name="notes" placeholder="Note on the invoice (optional)" className="input max-w-md" />
                <Submit>Invoice selected</Submit>
              </div>
            )}
          </ActionForm>
        ) : (
          table(false)
        )}

        {g.status !== "cancelled" && (
          <details className="mt-5 rounded-[12px] border border-hairline-strong p-4" open={deliverables.length === 0}>
            <summary className="cursor-pointer text-[14px] font-medium">Add a video</summary>
            <ActionForm action={createDeliverable.bind(null, g.id)} className="mt-4 grid gap-4 md:grid-cols-[2fr_1fr]">
              <Field label="Title" name="title">
                <input id="title" name="title" required className="input" placeholder="Launch film, 60s cut" />
              </Field>
              <Field label={g.billing_type === "retainer" ? "Price if over limit (₹)" : "Price (₹)"} name="price" hint={g.billing_type === "retainer" ? "Optional. Blank uses the retainer's extra-video price." : "Your client sees this as soon as the video is shared."}>
                <input id="price" name="price" inputMode="decimal" className="input" placeholder="0" />
              </Field>
              <div className="md:col-span-2">
                <Field label="Notes for the client" name="description">
                  <textarea id="description" name="description" rows={2} className="input" />
                </Field>
              </div>
              <div>
                <Submit>Add and upload</Submit>
              </div>
            </ActionForm>
          </details>
        )}
      </Section>

      <Section title="Settings">
        <ActionForm action={updateEngagement.bind(null, g.id)} className="grid gap-4 md:grid-cols-3">
          <Field label="Project name" name="title">
            <input id="title" name="title" defaultValue={g.title} className="input" />
          </Field>
          <Field label="Status" name="status">
            <select id="status" name="status" defaultValue={g.status} disabled={g.status === "cancelled"} className="input">
              <option value="active">Active</option>
              <option value="paused">Paused</option>
              <option value="completed">Completed</option>
              {g.status === "cancelled" && <option value="cancelled">Cancelled</option>}
            </select>
          </Field>
          {g.billing_type === "retainer" && (
            <>
              <Field label="Videos per month" name="slots_per_cycle">
                <input id="slots_per_cycle" name="slots_per_cycle" type="number" defaultValue={g.slots_per_cycle ?? ""} className="input" />
              </Field>
              <Field label="Extra video price (₹)" name="overage_price">
                <input id="overage_price" name="overage_price" defaultValue={g.overage_price_paise ? g.overage_price_paise / 100 : ""} className="input" />
              </Field>
              <Field label="Over the limit" name="overage_policy">
                <select id="overage_policy" name="overage_policy" defaultValue={g.overage_policy ?? ""} className="input">
                  <option value="">Your default</option>
                  <option value="topup_invoice">Send a top-up invoice</option>
                  <option value="hard_cap">Wait for next month</option>
                </select>
              </Field>
              <Field label="Unused videos" name="rollover_policy">
                <select id="rollover_policy" name="rollover_policy" defaultValue={g.rollover_policy ?? ""} className="input">
                  <option value="">Your default</option>
                  <option value="expire">Expire</option>
                  <option value="rollover">Roll over one month</option>
                  <option value="unlimited">Not a quota</option>
                </select>
              </Field>
              <Field label="If cancelled mid-month" name="cancel_policy">
                <select id="cancel_policy" name="cancel_policy" defaultValue={g.cancel_policy ?? ""} className="input">
                  <option value="">Your default</option>
                  <option value="finish_cycle">Finish the paid month</option>
                  <option value="lock_immediately">Stop unlocking now</option>
                </select>
              </Field>
            </>
          )}
          <div className="md:col-span-3">
            <Submit variant="secondary">Save settings</Submit>
          </div>
        </ActionForm>
      </Section>
    </>
  );
}

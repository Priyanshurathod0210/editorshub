import Link from "next/link";
import { notFound } from "next/navigation";
import { requireEditor } from "@/server/auth";
import { ActionForm, Submit } from "@/components/action-form";
import { Disclose, EmptyState, Field, PageHeader, Section, StatusBadge, billingLabel, fmtDate } from "@/components/ui";
import { Icon } from "@/components/icons/icon";
import { formatINR } from "@backend/domain/money";
import { requestNow } from "@/lib/time";
import type { Client, Deliverable, Engagement, Invoice, RetainerCycle } from "@backend/db/types";
import {
  cancelRetainerAction, createBatchInvoice, createDeliverable, issueRetainerInvoice,
  recordOfflineRetainerPayment, startAutopay, updateEngagement,
} from "../actions";
import "../../clients/clients.css";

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
  const retainer = g.billing_type === "retainer";

  function lockState(d: Deliverable) {
    if (d.unlocked_at)
      return (
        <span className="cl-lock is-open">
          <Icon name="unlock" size={15} /> {d.unlock_reason === "retainer" ? "Unlocked by retainer" : "Unlocked"}
        </span>
      );
    const inv = openInvoice.get(d.id);
    if (inv)
      return (
        <Link href={`/dashboard/invoices/${inv.id}`} className="cl-lock is-inv">
          <Icon name="invoices" size={15} /> On <span className="font-mono text-[12.5px]">{inv.number}</span>
        </Link>
      );
    if (d.awaiting_cycle)
      return (
        <span className="cl-lock is-wait">
          <Icon name="retainer" size={15} /> Waiting for a paid month
        </span>
      );
    return (
      <span className="cl-lock">
        <Icon name="lock" size={15} /> Locked
      </span>
    );
  }

  const list = (selectable: boolean) => (
    <div className={`cl-vids ${selectable ? "is-pick" : ""}`}>
      <div className="cl-vcols" aria-hidden="true">
        {selectable && <span />}
        <span>Video</span>
        <span>Review</span>
        <span>Full-quality file</span>
        <span className="text-right">Price</span>
      </div>
      <ul className="dash-rows">
        {deliverables.map((d) => (
          <li key={d.id} className="cl-vid">
            {selectable && (
              <span className="cl-vid-c">{billable.includes(d) && <input type="checkbox" name="d" value={d.id} defaultChecked={d.status === "approved"} className="check" aria-label={`Bill ${d.title}`} />}</span>
            )}
            <span className="cl-vid-main min-w-0">
              <Link href={`/dashboard/deliverables/${d.id}`} className="dash-stretch cl-vid-t">
                {d.title}
              </Link>
              <span className="cl-vid-d">Added {fmtDate(d.created_at)}</span>
            </span>
            <StatusBadge status={d.status} />
            {lockState(d)}
            {retainer && !d.price_paise ? <span className="cl-vid-p is-incl">Included</span> : <span className="cl-vid-p tabular">{formatINR(d.price_paise)}</span>}
          </li>
        ))}
      </ul>
    </div>
  );

  const used = current ? current.slots_used : 0;
  const allowed = current?.slots_allowed ?? null;
  const policy = {
    over: (g.overage_policy ?? editor.default_overage_policy) === "hard_cap" ? "Wait for next month" : "Send a top-up invoice",
    unused: { expire: "Expire at month end", rollover: "Roll over one month", unlimited: "Not a quota" }[g.rollover_policy ?? editor.default_rollover_policy],
    cancel: (g.cancel_policy ?? editor.default_cancel_policy) === "lock_immediately" ? "Stop unlocking now" : "Finish the paid month",
  };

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

      {retainer && (
        <Section title="Retainer" icon="retainer" description={`${formatINR(g.retainer_amount_paise)} a month${g.slots_per_cycle ? `, ${g.slots_per_cycle} videos` : ", no video limit"}.`}>
          <div className="cl-plan">
            <div>
              <p className="cl-plan-k">Each month</p>
              <p className="cl-plan-v tabular">{formatINR(g.retainer_amount_paise)}</p>
              <p className="cl-plan-s">{g.overage_price_paise ? `${formatINR(g.overage_price_paise)} per extra video` : "No extra-video price"}</p>
            </div>
            <div>
              <p className="cl-plan-k">This month</p>
              {current ? (
                <>
                  <p className="cl-plan-v tabular">
                    {used}
                    {allowed != null && <small> of {allowed} used</small>}
                    {allowed == null && <small> used</small>}
                  </p>
                  {allowed != null && (
                    <div className="meter" role="meter" aria-label="Videos used this month" aria-valuenow={used} aria-valuemin={0} aria-valuemax={allowed}>
                      <i style={{ ["--k" as string]: Math.min(1, allowed ? used / allowed : 0) }} />
                    </div>
                  )}
                </>
              ) : (
                <p className="cl-plan-v">-</p>
              )}
            </div>
            <div>
              <p className="cl-plan-k">Paid period</p>
              {current ? (
                <>
                  <p className="mt-[10px] text-[14px] font-medium">
                    {fmtDate(current.period_start)} to {fmtDate(current.period_end)}
                  </p>
                  <p className="cl-plan-s">{current.carried_over > 0 ? `${current.carried_over} carried over` : "Nothing carried over"}</p>
                </>
              ) : (
                <p className="mt-[10px] text-[14px] text-warning">No paid month right now</p>
              )}
            </div>
            <div>
              <p className="cl-plan-k">Autopay</p>
              <p className="mt-[10px]">{g.razorpay_subscription_id ? <StatusBadge status={g.subscription_status ?? "created"} /> : <span className="text-[14px] text-body">Not set up</span>}</p>
              {g.razorpay_subscription_id && <p className="cl-plan-s font-mono">{g.razorpay_subscription_id}</p>}
            </div>
          </div>
          {!current && (
            <p className="cl-warn">
              <Icon name="lock" size={15} /> Approved videos wait until a month is paid.
            </p>
          )}
          <dl className="cl-policies">
            <div>
              <dt>Over the limit</dt>
              <dd>{policy.over}</dd>
            </div>
            <div>
              <dt>Unused videos</dt>
              <dd>{policy.unused}</dd>
            </div>
            <div>
              <dt>If cancelled mid-month</dt>
              <dd>{policy.cancel}</dd>
            </div>
          </dl>
          {g.status !== "cancelled" && (
            <div className="cl-plan-acts">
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
            </div>
          )}
          {cycleList.length > 0 && (
            <div className="cl-history">
              <Disclose title="Past months" icon="arrow" hint={`${cycleList.length} ${cycleList.length === 1 ? "month" : "months"}`}>
                <div className="overflow-x-auto">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Period</th>
                        <th className="text-right">Videos</th>
                        <th className="text-right">State</th>
                      </tr>
                    </thead>
                    <tbody>
                      {cycleList.map((c) => (
                        <tr key={c.id}>
                          <td>
                            {fmtDate(c.period_start)} to {fmtDate(c.period_end)}
                          </td>
                          <td className="text-right tabular">{c.slots_allowed == null ? `${c.slots_used} used` : `${c.slots_used} of ${c.slots_allowed}`}</td>
                          <td className="text-right">
                            <StatusBadge status={c.status} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Disclose>
            </div>
          )}
        </Section>
      )}

      <Section
        title="Videos"
        icon="play"
        description={
          g.billing_type === "open_tab"
            ? "Tick the videos to bill, then send one invoice. They all unlock together when it's paid."
            : g.billing_type === "one_time"
              ? "When the client approves a cut, its invoice is issued automatically."
              : "Approved videos unlock straight away while the month is paid."
        }
      >
        {deliverables.length === 0 ? (
          <EmptyState icon="play" title="No videos yet" body="Add a video, upload your cut, and your client can review it from their link." />
        ) : g.billing_type === "open_tab" ? (
          <ActionForm action={createBatchInvoice.bind(null, g.id)}>
            {list(true)}
            {billable.length > 0 && (
              <div className="cl-bill-bar">
                <input name="notes" placeholder="Note on the invoice (optional)" aria-label="Note on the invoice" className="input" />
                <Submit>Invoice selected</Submit>
                <p>Approved videos are ticked. Each one unlocks when the invoice is paid.</p>
              </div>
            )}
          </ActionForm>
        ) : (
          list(false)
        )}

        {g.status !== "cancelled" && (
          <div className="mt-5">
            <Disclose title="Add a video" open={deliverables.length === 0}>
              <ActionForm action={createDeliverable.bind(null, g.id)} className="grid grid-cols-1 gap-4 md:grid-cols-[2fr_1fr]">
                <Field label="Title" name="title">
                  <input id="title" name="title" required className="input" placeholder="Launch film, 60s cut" />
                </Field>
                <Field label={retainer ? "Price if over limit (₹)" : "Price (₹)"} name="price" hint={retainer ? "Optional. Blank uses the retainer's extra-video price." : "Your client sees this as soon as the video is shared."}>
                  <input id="price" name="price" inputMode="decimal" className="input tabular" placeholder="0" />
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
            </Disclose>
          </div>
        )}
      </Section>

      <Section title="Settings" icon="settings">
        <ActionForm action={updateEngagement.bind(null, g.id)} className="grid grid-cols-1 gap-5 md:grid-cols-3">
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
          {retainer && (
            <>
              <Field label="Videos per month" name="slots_per_cycle">
                <input id="slots_per_cycle" name="slots_per_cycle" type="number" defaultValue={g.slots_per_cycle ?? ""} className="input tabular" />
              </Field>
              <Field label="Extra video price (₹)" name="overage_price">
                <input id="overage_price" name="overage_price" defaultValue={g.overage_price_paise ? g.overage_price_paise / 100 : ""} className="input tabular" />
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

      {retainer && g.status !== "cancelled" && (
        <div className="dash-danger">
          <div>
            <p className="dash-danger-h">Cancel this retainer</p>
            <p className="dash-danger-b">Autopay stops at once. Choose whether the paid month still unlocks approvals, or leave it to your policy ({policy.cancel.toLowerCase()}).</p>
          </div>
          <ActionForm action={cancelRetainerAction.bind(null, g.id)} confirm="Cancel this retainer? Autopay stops immediately." className="cl-cancel">
            <select name="mode" className="input" defaultValue="" aria-label="When to stop unlocking">
              <option value="">Use policy</option>
              <option value="finish_cycle">Finish paid month</option>
              <option value="lock_immediately">Stop unlocking now</option>
            </select>
            <Submit variant="danger">Cancel retainer</Submit>
          </ActionForm>
        </div>
      )}
    </>
  );
}

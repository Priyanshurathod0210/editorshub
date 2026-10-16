import { requireEditor, planFor } from "@/server/auth";
import { createAdminClient } from "@backend/db/admin";
import { ActionForm, Submit } from "@/components/action-form";
import { CopyButton } from "@/components/copy-button";
import { Disclose, Field, PageHeader, Section, StatusBadge, fmtDate } from "@/components/ui";
import { Icon } from "@/components/icons/icon";
import { daysUntil } from "@/lib/time";
import { formatINR } from "@backend/domain/money";
import { env } from "@backend/config/env";
import { SHOP_ENABLED } from "@backend/config/features";
import type { Plan } from "@backend/db/types";
import { GB, formatBytes, storageUsedBytes } from "@backend/billing/storage-quota";
import { payoutDetails, payoutQrUrl } from "@backend/billing/payout-details";
import { PayoutSection } from "./payout-section";
import { cancelPlan, deleteAccount, disconnectPayments, saveBusiness, savePaymentKeys, saveWatermark, subscribePlan } from "./actions";
import { WATERMARK_TEXT_MAX, defaultWatermarkLine } from "@backend/domain/watermark-text";
import "../site/site.css";

export const metadata = { title: "Settings" };

const TRIAL_DAYS = 14;

const FEATURES: [keyof Plan["features"], string][] = [
  ["portfolio", "Portfolio site with all templates"],
  ["custom_domain", "Custom domain"],
  ["shop", SHOP_ENABLED ? "Shop for LUTs, presets and templates" : "Shop for LUTs, presets and templates (coming soon)"],
  ["client_delivery", "Client review, invoices and paid unlocks"],
];

const EVENTS = ["payment.captured", "order.paid", "subscription.charged", "subscription.pending", "subscription.halted", "subscription.cancelled", "subscription.completed"];

export default async function SettingsPage() {
  const { editor } = await requireEditor();
  const admin = createAdminClient();
  const [{ data: acct }, { data: plans }, state, used, payout] = await Promise.all([
    admin.from("editor_payment_accounts").select("razorpay_key_id, mode, razorpay_webhook_secret_enc, updated_at").eq("editor_id", editor.id).maybeSingle(),
    admin.from("plans").select("*").eq("active", true).order("sort_order"),
    planFor(editor.id),
    storageUsedBytes(editor.id),
    payoutDetails(editor.id),
  ]);
  const qrUrl = await payoutQrUrl(payout);
  const limit = state.plan.storage_gb * GB;
  const pct = Math.min(100, (used / limit) * 100);
  const webhookUrl = `${env.appUrl()}/api/webhooks/razorpay/${editor.id}`;
  const trialDays = state.sub.status === "trialing" && state.sub.trial_ends_at ? daysUntil(state.sub.trial_ends_at) : null;

  return (
    <>
      <PageHeader title="Settings" description="Your plan, how clients pay you, and the details printed on invoices." />

      <Section
        id="plan"
        title="Plan"
        icon="card"
        description={
          <>
            You&apos;re on <strong className="text-ink">{state.plan.name}</strong>
            {state.sub.cancel_at_period_end && ", ending when this period closes"}.
          </>
        }
        actions={<StatusBadge status={state.sub.status} />}
      >
        <div className="st-now">
          <div>
            <p className="st-now-k">{trialDays !== null ? "Trial" : "Billing"}</p>
            {trialDays !== null ? (
              <>
                <p className="st-now-v tabular">
                  {trialDays} {trialDays === 1 ? "day" : "days"} left
                </p>
                <div className="meter" role="meter" aria-label="Trial used" aria-valuenow={TRIAL_DAYS - trialDays} aria-valuemin={0} aria-valuemax={TRIAL_DAYS}>
                  <i style={{ ["--k" as string]: Math.min(1, Math.max(0, (TRIAL_DAYS - trialDays) / TRIAL_DAYS)) }} />
                </div>
                <p className="st-now-s">Ends {fmtDate(state.sub.trial_ends_at)}. Choose a plan below to keep everything running.</p>
              </>
            ) : (
              <>
                <p className="st-now-v">
                  <span className="tabular">{formatINR(state.plan.price_paise)}</span>
                  <span className="text-[13px] font-medium tracking-normal text-muted [font-stretch:100%]">a month</span>
                </p>
                <p className="st-now-s">
                  {state.sub.current_period_end ? `${state.sub.cancel_at_period_end ? "Ends" : "Renews"} ${fmtDate(state.sub.current_period_end)}` : "No renewal date"}
                </p>
              </>
            )}
          </div>
          <div>
            <p className="st-now-k">Storage</p>
            <div className="st-now-row">
              <span className="text-body">
                <b className="text-ink">{formatBytes(used)}</b> of {state.plan.storage_gb} GB
              </span>
              <span className={`tabular ${pct > 90 ? "text-error-ink" : "text-muted"}`}>{Math.round(pct)}%</span>
            </div>
            <div className={`meter ${pct > 90 ? "is-hot" : ""}`} role="meter" aria-label="Storage used" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
              <i style={{ ["--k" as string]: Math.max(0.01, pct / 100) }} />
            </div>
            <p className="st-now-s">{pct > 90 ? "Nearly full. Delete old masters or move up a plan." : "Masters, shop files and site images. Previews don't count."}</p>
          </div>
        </div>
        <div className="st-plans">
          {((plans ?? []) as Plan[]).map((p) => {
            const current = p.key === state.plan.key && state.sub.status === "active";
            return (
              <div key={p.key} className={`st-plan ${p.key === "pro" ? "is-pro" : ""} ${current ? "is-current" : ""}`}>
                <div className="st-plan-h">
                  <p>{p.name}</p>
                  {current ? <span className="badge badge-success badge-dot">Current</span> : p.key === "pro" ? <span className="badge">Everything</span> : null}
                </div>
                <p className="st-plan-p">
                  <b className="tabular">{formatINR(p.price_paise)}</b> <span>a month</span>
                </p>
                <ul>
                  {FEATURES.filter(([k]) => p.features[k]).map(([, label]) => (
                    <li key={label}>
                      <Icon name="check" size={14} weight={2.4} /> {label}
                    </li>
                  ))}
                  <li>
                    <Icon name="check" size={14} weight={2.4} /> {p.storage_gb} GB storage
                  </li>
                </ul>
                <ActionForm action={subscribePlan.bind(null, p.key)}>
                  {current ? (
                    <span className="is-here">
                      <Icon name="check" size={15} weight={2.2} /> Your plan
                    </span>
                  ) : (
                    <Submit variant={p.key === "pro" ? "primary" : "secondary"} className="w-full">
                      {state.sub.status === "active" ? `Switch to ${p.name}` : `Choose ${p.name}`}
                    </Submit>
                  )}
                </ActionForm>
              </div>
            );
          })}
        </div>
        {state.sub.status === "active" && !state.sub.cancel_at_period_end && (
          <div className="st-quiet-row">
            <span>Cancelling keeps everything working until the end of the period you&apos;ve paid for.</span>
            <ActionForm action={cancelPlan} confirm="Cancel at the end of this billing period?">
              <Submit variant="danger" className="btn-sm">
                Cancel plan
              </Submit>
            </ActionForm>
          </div>
        )}
      </Section>

      <PayoutSection payout={payout} qrUrl={qrUrl} displayName={editor.display_name} />

      <Section
        id="payments"
        title="Online checkout: Razorpay"
        icon="card"
        description="Optional. Lets clients pay by card or netbanking inside the invoice, straight into your own Razorpay account. The platform never holds your money."
        actions={acct ? <StatusBadge status={acct.mode === "live" ? "active" : "trialing"} label={acct.mode === "live" ? "Live" : "Test mode"} /> : undefined}
      >
        {acct ? (
          <div className="st-conn">
            <span className="st-conn-dot" aria-hidden="true" />
            <span>
              Connected as <code>{acct.razorpay_key_id}</code>
            </span>
            <span className="text-muted">· updated {fmtDate(acct.updated_at)}</span>
          </div>
        ) : (
          <p className="note note-info mb-5">Not connected, and you don&apos;t need it. Clients pay you with the UPI or bank details above, and videos unlock when you mark the invoice paid.</p>
        )}
        {acct && !acct.razorpay_webhook_secret_enc && <p className="note note-warn mb-5">Add a webhook secret so retainers and missed payments sync automatically.</p>}
        <ActionForm action={savePaymentKeys} className="grid grid-cols-1 gap-5 md:grid-cols-3">
          <Field label="Key ID" name="key_id" hint="Razorpay Dashboard, Account & Settings, API keys.">
            <input id="key_id" name="key_id" defaultValue={acct?.razorpay_key_id ?? ""} placeholder="rzp_test_…" className="input font-mono text-[13px]" required spellCheck={false} />
          </Field>
          <Field label="Key Secret" name="key_secret" hint="Stored encrypted. Never shown again.">
            <input id="key_secret" name="key_secret" type="password" autoComplete="off" className="input font-mono text-[13px]" required />
          </Field>
          <Field label="Webhook secret" name="webhook_secret" hint="The secret you set on the webhook below.">
            <input id="webhook_secret" name="webhook_secret" type="password" autoComplete="off" className="input font-mono text-[13px]" />
          </Field>
          <div className="md:col-span-3">
            <p className="label" id="hook-l">
              Webhook URL
            </p>
            <div className="st-hook" aria-labelledby="hook-l">
              <code title={webhookUrl}>{webhookUrl}</code>
              <CopyButton value={webhookUrl} />
            </div>
            <p className="hint">Turn on these events for it:</p>
            <div className="st-events">
              {EVENTS.map((e) => (
                <code key={e}>{e}</code>
              ))}
            </div>
          </div>
          <div className="dash-actions md:col-span-3">
            <Submit>{acct ? "Update keys" : "Connect Razorpay"}</Submit>
          </div>
        </ActionForm>
        {acct && (
          <div className="st-quiet-row">
            <span>Disconnecting stops online payments until you reconnect. Paid work stays unlocked.</span>
            <ActionForm action={disconnectPayments} confirm="Disconnect? Clients won't be able to pay online until you reconnect.">
              <Submit variant="danger" className="btn-sm">
                Disconnect
              </Submit>
            </ActionForm>
          </div>
        )}
      </Section>

      <Section title="Invoicing and retainer defaults" icon="invoices" description="New retainers start with these. You can override them per client.">
        <ActionForm action={saveBusiness} className="grid grid-cols-1 gap-5 md:grid-cols-3">
          <Field label="Invoice prefix" name="invoice_prefix" hint="Numbers run on from here, e.g. MK-0007.">
            <input id="invoice_prefix" name="invoice_prefix" defaultValue={editor.invoice_prefix} className="input font-mono" />
          </Field>
          <Field label="GSTIN" name="gstin" hint="Optional. Printed on invoices.">
            <input id="gstin" name="gstin" defaultValue={editor.gstin ?? ""} className="input font-mono" />
          </Field>
          <div className="hidden md:block" />
          <div className="md:col-span-3">
            <Field label="Business address" name="business_address">
              <textarea id="business_address" name="business_address" rows={2} defaultValue={editor.business_address ?? ""} className="input" />
            </Field>
          </div>
          <Field label="Over the video limit" name="default_overage_policy">
            <select id="default_overage_policy" name="default_overage_policy" defaultValue={editor.default_overage_policy} className="input">
              <option value="topup_invoice">Send a top-up invoice</option>
              <option value="hard_cap">Wait for next month</option>
            </select>
          </Field>
          <Field label="Unused videos" name="default_rollover_policy">
            <select id="default_rollover_policy" name="default_rollover_policy" defaultValue={editor.default_rollover_policy} className="input">
              <option value="expire">Expire at month end</option>
              <option value="rollover">Roll over one month</option>
              <option value="unlimited">Not a quota</option>
            </select>
          </Field>
          <Field label="If cancelled mid-month" name="default_cancel_policy">
            <select id="default_cancel_policy" name="default_cancel_policy" defaultValue={editor.default_cancel_policy} className="input">
              <option value="finish_cycle">Finish the paid month</option>
              <option value="lock_immediately">Stop unlocking now</option>
            </select>
          </Field>
          <div className="md:col-span-3">
            <Submit>Save</Submit>
          </div>
        </ActionForm>
      </Section>

      <Section title="Review watermark" icon="watermark" description="Clients see one line drifting across the lower part of every preview, plus the timecode in the corner.">
        <ActionForm action={saveWatermark} className="grid grid-cols-1 gap-5 md:grid-cols-3">
          <div className="md:col-span-2">
            <Field label="Watermark text" name="watermark_text" hint={`Leave it empty to use “${defaultWatermarkLine(editor.display_name)}”. Applies to previews made from now on.`}>
              <input
                id="watermark_text"
                name="watermark_text"
                defaultValue={editor.watermark_text ?? ""}
                maxLength={WATERMARK_TEXT_MAX}
                placeholder={defaultWatermarkLine(editor.display_name)}
                className="input"
                autoComplete="off"
              />
            </Field>
          </div>
          <div className="md:col-span-3">
            <Submit>Save</Submit>
          </div>
        </ActionForm>
      </Section>

      <Section title="Your data" icon="shield" description="Everything we hold about your studio belongs to you.">
        <div className="st-export">
          <a href="/api/account/export" className="btn btn-secondary">
            Download all my data
          </a>
          <p>One JSON file: site, work, clients, projects, comments, invoices, shop orders and activity.</p>
        </div>
      </Section>

      <div className="dash-danger">
        <div className="st-delete w-full">
          <div>
            <p className="dash-danger-h">Delete my account</p>
            <p className="dash-danger-b">
              Permanently deletes your site, clients, every uploaded file and all invoices, and cancels your plan. Clients lose access to their links. It can&apos;t be undone, so download your data first.
            </p>
          </div>
          <Disclose title="I understand, delete it" icon="arrow">
            <ActionForm action={deleteAccount} confirm="Delete everything permanently?">
              <Field label={`Type ${editor.slug} to confirm`} name="confirm">
                <input id="confirm" name="confirm" autoComplete="off" spellCheck={false} className="input font-mono" />
              </Field>
              <Submit variant="danger">Delete account</Submit>
            </ActionForm>
          </Disclose>
        </div>
      </div>
    </>
  );
}

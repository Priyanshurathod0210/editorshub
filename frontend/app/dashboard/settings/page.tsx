import { requireEditor, planFor } from "@/server/auth";
import { createAdminClient } from "@backend/db/admin";
import { ActionForm, Submit } from "@/components/action-form";
import { CopyButton } from "@/components/copy-button";
import { Field, PageHeader, Section, StatusBadge, fmtDate } from "@/components/ui";
import { formatINR } from "@backend/domain/money";
import { env } from "@backend/config/env";
import type { Plan } from "@backend/db/types";
import { GB, formatBytes, storageUsedBytes } from "@backend/billing/storage-quota";
import { cancelPlan, deleteAccount, disconnectPayments, saveBusiness, savePaymentKeys, subscribePlan } from "./actions";

export const metadata = { title: "Settings" };

const FEATURES: [keyof Plan["features"], string][] = [
  ["portfolio", "Portfolio site with all templates"],
  ["custom_domain", "Custom domain"],
  ["shop", "Shop for LUTs, presets and templates"],
  ["client_delivery", "Client review, invoices and paid unlocks"],
];

export default async function SettingsPage() {
  const { editor } = await requireEditor();
  const admin = createAdminClient();
  const [{ data: acct }, { data: plans }, state, used] = await Promise.all([
    admin.from("editor_payment_accounts").select("razorpay_key_id, mode, razorpay_webhook_secret_enc, updated_at").eq("editor_id", editor.id).maybeSingle(),
    admin.from("plans").select("*").eq("active", true).order("sort_order"),
    planFor(editor.id),
    storageUsedBytes(editor.id),
  ]);
  const limit = state.plan.storage_gb * GB;
  const pct = Math.min(100, (used / limit) * 100);
  const webhookUrl = `${env.appUrl()}/api/webhooks/razorpay/${editor.id}`;

  return (
    <>
      <PageHeader title="Settings" />

      <div id="plan">
        <Section
          title="Plan"
          description={
            <>
              You&apos;re on <strong className="text-ink">{state.plan.name}</strong> <StatusBadge status={state.sub.status} />
              {state.sub.status === "trialing" && state.sub.trial_ends_at && ` until ${fmtDate(state.sub.trial_ends_at)}`}
              {state.sub.current_period_end && state.sub.status !== "trialing" && ` · renews ${fmtDate(state.sub.current_period_end)}`}
              {state.sub.cancel_at_period_end && " · ends at period close"}
            </>
          }
        >
          <div className="mb-6">
            <div className="flex justify-between text-[13px]">
              <span className="font-medium">Storage</span>
              <span className="text-body">
                {formatBytes(used)} of {state.plan.storage_gb} GB
              </span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-surface-strong">
              <div className={`h-full ${pct > 90 ? "bg-error-ink" : "bg-ink"}`} style={{ width: `${Math.max(1, pct)}%` }} />
            </div>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {((plans ?? []) as Plan[]).map((p) => {
              const current = p.key === state.plan.key && state.sub.status === "active";
              const featured = p.key === "pro";
              return (
                <div key={p.key} className={`${featured ? "card-dark" : "card"} flex flex-col p-6`}>
                  <p className="text-[16px] font-semibold">{p.name}</p>
                  <p className="mt-2">
                    <span className="display-md">{formatINR(p.price_paise)}</span>
                    <span className={featured ? "text-on-dark-soft" : "text-body"}>/month</span>
                  </p>
                  <ul className={`mt-4 flex-1 space-y-2 text-[13px] ${featured ? "text-on-dark-soft" : "text-body"}`}>
                    {FEATURES.filter(([k]) => p.features[k]).map(([, label]) => (
                      <li key={label}>✓ {label}</li>
                    ))}
                    <li>✓ {p.storage_gb} GB storage</li>
                  </ul>
                  <ActionForm action={subscribePlan.bind(null, p.key)} className="mt-5">
                    {current ? (
                      <span className="badge">Current plan</span>
                    ) : (
                      <Submit variant={featured ? "secondary" : "primary"} className="w-full">
                        {state.sub.status === "active" ? `Switch to ${p.name}` : `Choose ${p.name}`}
                      </Submit>
                    )}
                  </ActionForm>
                </div>
              );
            })}
          </div>
          {state.sub.status === "active" && !state.sub.cancel_at_period_end && (
            <ActionForm action={cancelPlan} confirm="Cancel at the end of this billing period?" className="mt-5">
              <Submit variant="danger">Cancel plan</Submit>
            </ActionForm>
          )}
        </Section>
      </div>

      <div id="payments">
        <Section
          title="Get paid: Razorpay"
          description="Client payments go straight to your own Razorpay account. The platform never holds your money."
          actions={acct ? <StatusBadge status={acct.mode === "live" ? "active" : "trialing"} label={acct.mode === "live" ? "Live" : "Test mode"} /> : undefined}
        >
          {acct && (
            <p className="mb-5 text-[14px]">
              Connected as <span className="font-mono">{acct.razorpay_key_id}</span>
              {!acct.razorpay_webhook_secret_enc && <span className="text-warning"> · add a webhook secret so retainers and missed payments sync automatically</span>}
            </p>
          )}
          <ActionForm action={savePaymentKeys} className="grid gap-4 md:grid-cols-3">
            <Field label="Key ID" name="key_id" hint="Razorpay Dashboard → Account & Settings → API keys">
              <input id="key_id" name="key_id" defaultValue={acct?.razorpay_key_id ?? ""} placeholder="rzp_test_…" className="input font-mono text-[13px]" required />
            </Field>
            <Field label="Key Secret" name="key_secret" hint="Stored encrypted. Never shown again.">
              <input id="key_secret" name="key_secret" type="password" autoComplete="off" className="input font-mono text-[13px]" required />
            </Field>
            <Field label="Webhook secret" name="webhook_secret" hint="The secret you set on the webhook below.">
              <input id="webhook_secret" name="webhook_secret" type="password" autoComplete="off" className="input font-mono text-[13px]" />
            </Field>
            <div className="md:col-span-3">
              <p className="label">Webhook URL</p>
              <div className="flex flex-wrap items-center gap-2">
                <code className="rounded-[8px] bg-surface-dark px-3 py-2 font-mono text-[12px] text-white">{webhookUrl}</code>
                <CopyButton value={webhookUrl} />
              </div>
              <p className="hint">
                Events: <span className="font-mono">payment.captured, order.paid, subscription.charged, subscription.pending, subscription.halted, subscription.cancelled, subscription.completed</span>
              </p>
            </div>
            <div className="md:col-span-3">
              <Submit>{acct ? "Update keys" : "Connect Razorpay"}</Submit>
            </div>
          </ActionForm>
          {acct && (
            <ActionForm action={disconnectPayments} confirm="Disconnect? Clients won't be able to pay online until you reconnect." className="mt-4">
              <Submit variant="danger">Disconnect</Submit>
            </ActionForm>
          )}
        </Section>
      </div>

      <Section title="Invoicing and retainer defaults" description="New retainers start with these. You can override them per client.">
        <ActionForm action={saveBusiness} className="grid gap-4 md:grid-cols-3">
          <Field label="Invoice prefix" name="invoice_prefix">
            <input id="invoice_prefix" name="invoice_prefix" defaultValue={editor.invoice_prefix} className="input font-mono" />
          </Field>
          <Field label="GSTIN" name="gstin" hint="Optional. Printed on invoices.">
            <input id="gstin" name="gstin" defaultValue={editor.gstin ?? ""} className="input font-mono" />
          </Field>
          <div />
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
      <Section title="Your data" description="Everything we hold about your studio belongs to you.">
        <div className="flex flex-wrap items-center gap-3">
          <a href="/api/account/export" className="btn btn-secondary">
            Download all my data (JSON)
          </a>
          <span className="text-[13px] text-body">Site, work, clients, projects, comments, invoices, shop orders and activity.</span>
        </div>
        <details className="mt-6 rounded-[12px] border border-hairline-strong p-4">
          <summary className="cursor-pointer text-[14px] font-medium text-error-ink">Delete my account</summary>
          <p className="mt-3 max-w-xl text-[14px] text-body">
            This permanently deletes your site, clients, every uploaded file and all invoices, and cancels your plan. Clients lose access to their links. It can&apos;t be undone, so download your data first.
          </p>
          <ActionForm action={deleteAccount} confirm="Delete everything permanently?" className="mt-4 flex flex-wrap items-end gap-3">
            <Field label={`Type ${editor.slug} to confirm`} name="confirm">
              <input id="confirm" name="confirm" autoComplete="off" className="input w-64" />
            </Field>
            <Submit variant="danger">Delete account</Submit>
          </ActionForm>
        </details>
      </Section>
    </>
  );
}

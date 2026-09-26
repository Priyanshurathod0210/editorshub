"use client";

import { useState } from "react";

const TYPES = [
  {
    key: "one_time",
    name: "One-time",
    body: "A single project. When the client approves a cut, an invoice is issued; the full file unlocks when it's paid.",
  },
  {
    key: "retainer",
    name: "Monthly retainer",
    body: "Client pays each month up front. Approved cuts unlock instantly while the month is paid.",
  },
  {
    key: "open_tab",
    name: "Open tab",
    body: "No fixed count. You price each video as you upload; bundle any of them into one invoice whenever you like.",
  },
];

export function EngagementFields({ defaults }: { defaults: { overage: string; rollover: string; cancel: string } }) {
  const [type, setType] = useState("one_time");
  return (
    <div className="space-y-5">
      <div>
        <label className="label" htmlFor="title">
          Project name
        </label>
        <input id="title" name="title" required className="input" placeholder="Brand film, October reels…" />
      </div>
      <fieldset>
        <legend className="label">How does this client pay?</legend>
        <div className="grid gap-3 md:grid-cols-3">
          {TYPES.map((t) => (
            <label key={t.key} className="cursor-pointer rounded-[12px] border border-hairline-strong p-4 has-[:checked]:border-ink has-[:checked]:shadow-[0_0_0_1px_#171717]">
              <input type="radio" name="billing_type" value={t.key} checked={type === t.key} onChange={() => setType(t.key)} className="sr-only" />
              <p className="text-[14px] font-semibold">{t.name}</p>
              <p className="mt-1 text-[13px] text-body">{t.body}</p>
            </label>
          ))}
        </div>
      </fieldset>

      {type === "retainer" && (
        <div className="grid gap-5 rounded-[12px] bg-canvas-soft p-5 md:grid-cols-3">
          <div>
            <label className="label" htmlFor="retainer_amount">
              Monthly amount (₹)
            </label>
            <input id="retainer_amount" name="retainer_amount" inputMode="decimal" required className="input" placeholder="25000" />
          </div>
          <div>
            <label className="label" htmlFor="slots_per_cycle">
              Videos per month
            </label>
            <input id="slots_per_cycle" name="slots_per_cycle" type="number" min={0} className="input" placeholder="8" />
            <p className="hint">Leave blank for no limit.</p>
          </div>
          <div>
            <label className="label" htmlFor="overage_price">
              Price per extra video (₹)
            </label>
            <input id="overage_price" name="overage_price" inputMode="decimal" className="input" placeholder="3000" />
          </div>
          <div>
            <label className="label" htmlFor="overage_policy">
              Over the limit
            </label>
            <select id="overage_policy" name="overage_policy" defaultValue={defaults.overage} className="input">
              <option value="topup_invoice">Send a top-up invoice</option>
              <option value="hard_cap">Wait for next month</option>
            </select>
          </div>
          <div>
            <label className="label" htmlFor="rollover_policy">
              Unused videos
            </label>
            <select id="rollover_policy" name="rollover_policy" defaultValue={defaults.rollover} className="input">
              <option value="expire">Expire at month end</option>
              <option value="rollover">Roll over one month</option>
              <option value="unlimited">Not a quota</option>
            </select>
          </div>
          <div>
            <label className="label" htmlFor="cancel_policy">
              If cancelled mid-month
            </label>
            <select id="cancel_policy" name="cancel_policy" defaultValue={defaults.cancel} className="input">
              <option value="finish_cycle">Finish the paid month</option>
              <option value="lock_immediately">Stop unlocking now</option>
            </select>
          </div>
        </div>
      )}
      {type === "open_tab" && (
        <p className="rounded-[12px] bg-canvas-soft p-4 text-[13px] text-body">
          Your client will be asked to accept that the platform isn&apos;t a party to your payment arrangement. Your real protection is the watermark lock: nothing unlocks until an invoice is paid.
        </p>
      )}
    </div>
  );
}

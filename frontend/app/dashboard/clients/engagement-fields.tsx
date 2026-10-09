"use client";

import { useState } from "react";

const TYPES: { key: string; name: string; body: string }[] = [
  {
    key: "one_time",
    name: "One-time",
    body: "A single project. Approving a cut issues its invoice; the full file unlocks when it's paid.",
  },
  {
    key: "retainer",
    name: "Monthly retainer",
    body: "They pay each month up front. Approved cuts unlock at once while the month is paid.",
  },
  {
    key: "open_tab",
    name: "Open tab",
    body: "No fixed count. Price each cut as you upload it, and bill any of them together when you like.",
  },
];

/** The fields for a project: its name, how it's billed, and a retainer's terms. */
export function EngagementFields({ defaults }: { defaults: { overage: string; rollover: string; cancel: string } }) {
  const [type, setType] = useState("one_time");
  return (
    <div className="cl-eng">
      <div className="fields is-new">
        <div className="fld">
          <label htmlFor="title">Project name</label>
          <input id="title" name="title" required maxLength={120} className="fld-in" placeholder="Brand film, October reels…" autoComplete="off" />
        </div>
      </div>
      <fieldset className="cl-bill">
        <legend className="cl-bill-k">How they pay</legend>
        <div className="cl-bill-opts">
          {TYPES.map((t) => (
            <label key={t.key} className="cl-bill-o">
              <input type="radio" name="billing_type" value={t.key} checked={type === t.key} onChange={() => setType(t.key)} className="sr-only" />
              <span className="cl-bill-t">
                <i aria-hidden="true" />
                {t.name}
              </span>
              <span className="cl-bill-b">{t.body}</span>
            </label>
          ))}
        </div>
      </fieldset>

      {type === "retainer" && (
        <div className="fields is-new cl-terms">
          <p className="cap cl-terms-h">Retainer terms</p>
          <div className="fld">
            <label htmlFor="retainer_amount">A month</label>
            <span className="fld-money">
              <span aria-hidden="true">₹</span>
              <input id="retainer_amount" name="retainer_amount" inputMode="decimal" required className="fld-in num" placeholder="25000" />
            </span>
          </div>
          <div className="fld">
            <label htmlFor="slots_per_cycle">Cuts a month</label>
            <input id="slots_per_cycle" name="slots_per_cycle" type="number" min={0} className="fld-in num" placeholder="No limit" />
          </div>
          <div className="fld">
            <label htmlFor="overage_price">Each extra cut</label>
            <span className="fld-money">
              <span aria-hidden="true">₹</span>
              <input id="overage_price" name="overage_price" inputMode="decimal" className="fld-in num" placeholder="3000" />
            </span>
          </div>
          <div className="fld">
            <label htmlFor="overage_policy">Over the limit</label>
            <select id="overage_policy" name="overage_policy" defaultValue={defaults.overage} className="fld-in">
              <option value="topup_invoice">Send a top-up invoice</option>
              <option value="hard_cap">Wait for next month</option>
            </select>
          </div>
          <div className="fld">
            <label htmlFor="rollover_policy">Unused cuts</label>
            <select id="rollover_policy" name="rollover_policy" defaultValue={defaults.rollover} className="fld-in">
              <option value="expire">Expire at month end</option>
              <option value="rollover">Roll over one month</option>
              <option value="unlimited">Not a quota</option>
            </select>
          </div>
          <div className="fld">
            <label htmlFor="cancel_policy">If cancelled</label>
            <select id="cancel_policy" name="cancel_policy" defaultValue={defaults.cancel} className="fld-in">
              <option value="finish_cycle">Finish the paid month</option>
              <option value="lock_immediately">Stop unlocking now</option>
            </select>
          </div>
        </div>
      )}
      {type === "open_tab" && (
        <p className="cl-aside">
          Your client is asked to accept that Dailie isn&apos;t a party to your payment arrangement. Your real protection is the lock: nothing unlocks until an invoice is paid.
        </p>
      )}
    </div>
  );
}

import Link from "next/link";
import { LEGAL } from "@/lib/legal";
import { DocHead, Mail, Toc, headings } from "../doc-head";

export const metadata = { title: "Refunds and cancellation" };

const SECTIONS: [string, string][] = [
  ["covers", "What this policy covers"],
  ["trial", "Free trial"],
  ["cancel", "Cancelling your plan"],
  ["refunds", "When we refund"],
  ["how", "How to ask for a refund"],
  ["processing", "How refunds are paid"],
  ["changes", "Changing plans"],
  ["clients", "Payments to editors"],
];

export default function Refunds() {
  const h = headings(SECTIONS);
  return (
    <>
      <DocHead kicker="Refund and cancellation policy" title="Refunds and cancellation">
        <p>Dailie plans are monthly and you can cancel at any time. This page sets out, in plain terms, how cancellation works, when we give refunds and how long they take.</p>
      </DocHead>
      <Toc items={SECTIONS} />

      {h(0)}
      <p>
        This policy applies to payments made to Dailie for plans (Portfolio, Studio and Pro), which are processed by Razorpay. It does not apply to money a client pays an editor; those payments go to the editor, not to Dailie (see section 8). It forms part of our{" "}
        <Link href="/legal/terms">Terms and conditions</Link>.
      </p>

      {h(1)}
      <p>
        Every new account gets 14 days of the Pro plan free. No card or payment details are asked for, and nothing is charged when the trial ends. If you do not choose a paid plan, your plan simply becomes inactive. There is nothing to cancel and nothing to refund.
      </p>

      {h(2)}
      <ul>
        <li>
          You can cancel at any time from <strong>Settings</strong> in your dashboard, or by writing to <Mail to={LEGAL.support} /> from the email address on your account.
        </li>
        <li>Cancellation stops all future charges. Your plan stays active until the end of the monthly period you have already paid for, and then ends.</li>
        <li>When the plan ends, your site is paused and new deliveries stop, but clients keep access to work they have already paid for. Your account and files are kept for at least 90 days in case you return.</li>
        <li>Deleting your account also cancels your plan straight away.</li>
      </ul>

      {h(3)}
      <p className="lg-key">Plan payments are for a month of service paid in advance. We do not give partial refunds for unused days in a month, or for months in which the service was available but not used.</p>
      <p>We will give a full refund of the affected payment when:</p>
      <ul>
        <li>you were charged more than once for the same plan and period (a duplicate charge);</li>
        <li>you were charged after your cancellation took effect;</li>
        <li>you were charged the wrong amount because of an error on our side; or</li>
        <li>Dailie was unavailable for a substantial part of the paid period because of a fault on our side, and we could not fix it within a reasonable time.</li>
      </ul>
      <p>We also consider any other request in good faith, and we will always refund where the law requires it.</p>

      {h(4)}
      <ol className="lg-list">
        <li>
          Email <Mail to={LEGAL.support} /> within 7 days of the charge, from the email address on your Dailie account.
        </li>
        <li>Include the date and amount of the charge and, if you have it, the Razorpay payment ID from your receipt, and tell us briefly what went wrong.</li>
        <li>We reply within 2 business days to confirm whether the refund is approved, or to ask for anything we need.</li>
      </ol>
      <p>Requests made after 7 days are still looked at, but we cannot promise a refund for them except where the law requires one.</p>

      {h(5)}
      <ul>
        <li>Approved refunds are made through Razorpay to the original payment method (the same card, UPI account or bank account you paid with).</li>
        <li>We start the refund within 2 business days of approving it. The money normally reaches you within 5 to 7 business days after that, depending on your bank or card issuer.</li>
        <li>Refunds are made in Indian rupees for the amount you paid. We do not charge any fee for a refund.</li>
        <li>If a refund has not reached you after 10 business days, write to us with the details and we will trace it with Razorpay.</li>
      </ul>

      {h(6)}
      <p>
        You can move to a different plan from Settings at any time. The new plan is billed from the day you switch and runs monthly from then. We do not prorate the remaining part of the previous plan. If you are ever charged for two plans for the same period, write to us and we will
        refund the overlap.
      </p>

      {h(7)}
      <p>
        Clients pay editors directly, either online into the editor&rsquo;s own Razorpay account or by a method agreed with the editor such as UPI or bank transfer. Dailie does not receive, hold or control that money, so we cannot refund it or cancel those payments. Requests for a
        refund of a payment made to an editor, and any dispute about the editor&rsquo;s work or invoice, must be made to the editor. The editor&rsquo;s own refund terms apply. If a paid file does not unlock because of a problem with Dailie, write to us and we will fix it.
      </p>
      <p>
        Questions about this policy: <Mail to={LEGAL.support} />. Complaints: our Grievance Officer at <Mail to={LEGAL.founder} />.
      </p>
    </>
  );
}

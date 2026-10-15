import Link from "next/link";
import { LEGAL } from "@/lib/legal";
import { DocHead, Mail } from "../doc-head";

export const metadata = { title: "Contact us" };

export default function Contact() {
  return (
    <>
      <DocHead kicker="Contact us" title="Contact us">
        <p>Dailie is run by {LEGAL.operator}. The quickest way to reach us is by email, and every message is read by a person.</p>
      </DocHead>

      <h2>Get in touch</h2>
      <dl className="lg-facts">
        <div>
          <dt>Support</dt>
          <dd>
            <Mail to={LEGAL.support} />
            <br />
            Accounts, plans, billing, refunds, delivery problems and anything else about using Dailie. We reply within 2 business days, usually sooner.
          </dd>
        </div>
        <div>
          <dt>Founder and grievances</dt>
          <dd>
            <Mail to={LEGAL.founder} />
            <br />
            Complaints, privacy and data requests, legal notices, and anything you would like to raise with the founder directly.
          </dd>
        </div>
        <div>
          <dt>Operated by</dt>
          <dd>{LEGAL.operator}, an individual based in India (Dailie is not yet a registered company)</dd>
        </div>
        <div>
          <dt>Website</dt>
          <dd>
            <a href={LEGAL.site}>dailie.si</a>
          </dd>
        </div>
        <div>
          <dt>Postal address and phone</dt>
          <dd>Available on request by email.</dd>
        </div>
      </dl>

      <h2>Grievance Officer</h2>
      <p>
        In line with the Information Technology Act, 2000 and the Digital Personal Data Protection Act, 2023, our Grievance Officer is {LEGAL.operator}, reachable at <Mail to={LEGAL.founder} />. We acknowledge every grievance within 48 hours and resolve it within 15 days.
      </p>

      <h2>Before you write</h2>
      <ul>
        <li>
          <strong>Editors:</strong> please write from the email address on your Dailie account, so we can find it quickly. For a payment question, include the Razorpay payment ID from your receipt if you have it.
        </li>
        <li>
          <strong>Clients:</strong> questions about a piece of work, an invoice or a refund of a payment you made to an editor should go to that editor, who is your contact for the work. Write to us if something on Dailie itself isn&rsquo;t working, for example a file that has not unlocked
          after your payment was confirmed.
        </li>
        <li>
          <strong>Reporting content:</strong> to report a site or file that infringes your rights or breaks our <Link href="/legal/terms">Terms</Link>, email <Mail to={LEGAL.support} /> with the address of the page and the reason.
        </li>
      </ul>
    </>
  );
}

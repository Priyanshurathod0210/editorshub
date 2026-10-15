import Link from "next/link";
import { LEGAL } from "@/lib/legal";
import { DocHead, Mail, Toc, headings } from "../doc-head";

export const metadata = { title: "Privacy policy" };

const SECTIONS: [string, string][] = [
  ["scope", "Who we are and what this covers"],
  ["collect", "What we collect"],
  ["use", "How we use it"],
  ["cookies", "Cookies and browser storage"],
  ["share", "Who we share it with"],
  ["where", "Where your data is stored"],
  ["retention", "How long we keep it"],
  ["security", "How we protect it"],
  ["rights", "Your rights"],
  ["clients", "If you are an editor's client or visitor"],
  ["children", "Children"],
  ["grievance", "Grievance Officer"],
  ["changes", "Changes to this policy"],
];

const PROCESSORS: [string, string][] = [
  ["Supabase", "Database and sign-in. Stores account details and everything you create in the dashboard."],
  ["Vercel", "Hosting for dailie.si and editors' sites. Handles every web request and keeps short-lived request logs."],
  ["Backblaze B2", "File storage for uploaded videos, previews, images and other files, in a private bucket."],
  ["Modal", "Video processing: rendering watermarked previews, posters and web copies of portfolio videos. Files are processed and not kept there."],
  ["Resend", "Sending email: sign-in codes, review links, invoices, receipts and notifications."],
  ["Razorpay", "Payments for Dailie plans. When an editor connects their own Razorpay account, Razorpay also processes their clients' payments, for the editor."],
];

export default function Privacy() {
  const h = headings(SECTIONS);
  return (
    <>
      <DocHead kicker="Privacy policy" title="Privacy policy">
        <p>
          This policy explains what personal data Dailie collects, why, who it is shared with and the choices and rights you have. We collect only what we need to run the service, we never sell personal data, and we do not use it for advertising.
        </p>
      </DocHead>
      <Toc items={SECTIONS} />

      {h(0)}
      <p>
        Dailie (<a href={LEGAL.site}>{LEGAL.site}</a>) is operated by {LEGAL.operator}, an individual based in India. This policy is written to meet the Digital Personal Data Protection Act, 2023 (&ldquo;DPDP Act&rdquo;) and the Information Technology Act, 2000 and the rules under
        it. It covers editors who use Dailie, clients who use an editor&rsquo;s review links, and visitors to dailie.si and to editors&rsquo; sites.
      </p>
      <ul>
        <li>
          For editors&rsquo; own accounts, and for visitors to dailie.si, Dailie decides how personal data is used (a &ldquo;Data Fiduciary&rdquo; under the DPDP Act).
        </li>
        <li>
          For data that an editor enters or collects about their clients and visitors (for example a client&rsquo;s name and email, their notes, or a message sent through an editor&rsquo;s contact form), the editor decides how it is used and Dailie processes it on the
          editor&rsquo;s behalf (a &ldquo;Data Processor&rdquo;). The editor is responsible for having a lawful reason to share it with us.
        </li>
      </ul>

      {h(1)}
      <h3>Editors</h3>
      <ul>
        <li>Account details: name, email address and sign-in information.</li>
        <li>Profile and site content: display name, site address, bio, location, photo, portfolio projects, testimonials and anything else you add to your site.</li>
        <li>Business details you choose to add for invoices, such as a business address and GSTIN.</li>
        <li>Your work: videos, images and other files you upload, and the projects, versions, notes, invoices and records you create.</li>
        <li>Plan and billing records: your plan, trial and renewal dates, and Razorpay subscription and payment identifiers.</li>
        <li>If you connect your own Razorpay account: its key ID and secret, stored encrypted (AES-256-GCM) and readable only by our servers when they create a payment for you.</li>
      </ul>
      <h3>Clients</h3>
      <ul>
        <li>The name, email address and any other details the editor enters for you.</li>
        <li>What you do on your review link: notes and their timestamps, approvals, the acceptance of any open-tab statement, and invoices issued to you.</li>
        <li>For each download of a full-quality file: the time, IP address and browser, recorded to protect the editor&rsquo;s files.</li>
        <li>For payments: Razorpay payment and order identifiers, amount and status. Card, UPI and bank details are entered on Razorpay and never reach us.</li>
      </ul>
      <h3>Visitors</h3>
      <ul>
        <li>Whatever you type into an editor&rsquo;s contact form (such as your name, email, budget and message), which is passed to that editor.</li>
        <li>Technical data that every web request carries, such as IP address, browser type and the page requested, kept in short-lived server logs and used for security and rate limiting.</li>
      </ul>

      {h(2)}
      <p>We use personal data only to provide and protect Dailie:</p>
      <ul>
        <li>to create and run your account, publish your site and deliver your work to the clients you choose;</li>
        <li>to render watermarked previews and web copies of videos, and to release full-quality files only when they are paid for;</li>
        <li>to send the emails the service depends on: sign-in codes, review links, notifications of notes and approvals, invoices, receipts and download links;</li>
        <li>to bill your plan and keep accurate records of payments and file releases;</li>
        <li>to prevent fraud, abuse and unauthorised access, and to keep an audit trail of actions that involve money; and</li>
        <li>to meet legal obligations, such as keeping financial records and responding to lawful requests.</li>
      </ul>
      <p>
        We process your data on the basis of your consent, given when you sign up or use a review link, and for the legitimate uses the DPDP Act allows, such as providing a service you asked for or meeting a legal obligation. You can withdraw consent at any time by deleting your account
        or writing to us; this does not affect processing that already took place.
      </p>
      <p>We send service emails only. We will not send you marketing email unless you have asked for it, and every such email will let you opt out.</p>

      {h(3)}
      <p>
        Dailie uses only the cookies it needs to work: a sign-in session cookie for editors, so you stay signed in to your dashboard. The dashboard also uses your browser&rsquo;s local storage to resume a large upload if it is interrupted. We do not use advertising cookies or
        third-party tracking, and we do not run analytics that follow you across sites.
      </p>

      {h(4)}
      <p>We share personal data only with the service providers that run parts of Dailie for us, under contracts that require them to protect it and use it only to provide their service:</p>
      <dl className="lg-facts">
        {PROCESSORS.map(([name, what]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{what}</dd>
          </div>
        ))}
      </dl>
      <p>We will update this list before we add or replace a provider. Apart from these providers, personal data is shared only:</p>
      <ul>
        <li>between an editor and the clients and visitors they deal with, as the service is designed to do (for example, a client&rsquo;s notes are shown to their editor);</li>
        <li>when the law requires it, or to respond to a valid request from a court or government authority; or</li>
        <li>to protect the rights, safety or property of our users, the public or Dailie, for example to prevent fraud.</li>
      </ul>
      <p>We do not sell, rent or trade personal data.</p>

      {h(5)}
      <p>
        Our providers store and process data on their servers, some of which are outside India (including in the United States and the European Union). Where data is transferred outside India, we do so in line with the DPDP Act and only to countries it does not restrict, and our
        providers apply security measures at least as strong as those described here.
      </p>

      {h(6)}
      <ul>
        <li>We keep an editor&rsquo;s account and content while the account exists.</li>
        <li>If a plan lapses, we keep the account and files for at least 90 days so the editor can renew or export them. After that we may delete them, and we email the editor before we do.</li>
        <li>
          When an editor deletes their account, we delete their site, files, clients, projects, notes, invoices and other records straight away. Copies in our providers&rsquo; routine backups are overwritten within 30 days.
        </li>
        <li>Review links expire, by default after 90 days. Client data is kept with the editor&rsquo;s account and deleted with it, or earlier at the editor&rsquo;s request.</li>
        <li>Server request logs are kept for a short period for security and are then deleted by our hosting provider.</li>
        <li>Where the law requires us to keep a record for longer (for example records of payments for tax purposes), we keep only what is required, for as long as required.</li>
      </ul>

      {h(7)}
      <ul>
        <li>All traffic to Dailie is encrypted in transit (HTTPS).</li>
        <li>Each editor&rsquo;s data is isolated from every other editor&rsquo;s by access rules enforced in the database itself.</li>
        <li>Files are kept in private storage. Nothing is publicly listed; every file is served through a short-lived signed link after our checks, and full-quality files only after payment.</li>
        <li>Review links are long random tokens, stored only in hashed or encrypted form, and they expire.</li>
        <li>Payment secrets are encrypted, and payment amounts are always checked against Razorpay on our servers, never trusted from a browser.</li>
      </ul>
      <p>
        No system is perfectly secure. If a personal data breach affects you, we will inform you and the Data Protection Board of India as the DPDP Act requires.
      </p>

      {h(8)}
      <p>Under the DPDP Act you have the right to:</p>
      <ul>
        <li>
          <strong>Access</strong> a summary of the personal data we hold about you and how we use it, and the identities of those we have shared it with;
        </li>
        <li>
          <strong>Correction and completion</strong> of data that is inaccurate or incomplete, and updates to it;
        </li>
        <li>
          <strong>Erasure</strong> of your data when it is no longer needed for the purpose it was collected for, or when you withdraw consent, unless the law requires us to keep it;
        </li>
        <li>
          <strong>Grievance redressal</strong>: to have a complaint about how we handle your data dealt with by our Grievance Officer, and then to approach the Data Protection Board of India; and
        </li>
        <li>
          <strong>Nomination</strong>: to name another person to exercise these rights for you in the event of your death or incapacity.
        </li>
      </ul>
      <p>
        Editors can exercise most of these rights themselves: edit your details in the dashboard, download all your data as one file from <strong>Settings, Your data</strong>, and permanently delete your account and everything in it from <strong>Settings, Delete my account</strong>.
        For anything else, including nomination, write to <Mail to={LEGAL.support} /> from the email address on your account. We may need to confirm your identity before acting, and we respond within 15 days.
      </p>

      {h(9)}
      <p>
        If you are a client or a visitor of an editor&rsquo;s site, the editor decides what data about you is entered into Dailie and how it is used. Please contact the editor first to access, correct or delete it. You can also write to us at <Mail to={LEGAL.support} />: we will pass
        your request to the editor, and where the editor does not respond we will help you directly as far as the law allows.
      </p>

      {h(10)}
      <p>
        Dailie is not meant for anyone under 18, and we do not knowingly collect personal data from children. Editors must not upload children&rsquo;s personal data without the verifiable consent of a parent or guardian. If you believe a child&rsquo;s data has reached us without that
        consent, write to us and we will delete it.
      </p>

      {h(11)}
      <dl className="lg-facts">
        <div>
          <dt>Grievance Officer</dt>
          <dd>{LEGAL.operator}</dd>
        </div>
        <div>
          <dt>Email</dt>
          <dd>
            <Mail to={LEGAL.founder} />
          </dd>
        </div>
        <div>
          <dt>Response</dt>
          <dd>Acknowledged within 48 hours and resolved within 15 days.</dd>
        </div>
        <div>
          <dt>Postal address</dt>
          <dd>Available on request by email.</dd>
        </div>
      </dl>
      <p>If you are not satisfied with our response, you may complain to the Data Protection Board of India.</p>

      {h(12)}
      <p>
        We may update this policy when Dailie or the law changes. The date at the top shows when it last changed. If a change affects how we use your personal data in a significant way, we will email editors before it takes effect. Our other policies are listed beside this page, and
        our <Link href="/legal/contact">Contact page</Link> has every way to reach us.
      </p>
    </>
  );
}

import Link from "next/link";
import { PLANS } from "@/components/marketing";
import { formatINR } from "@backend/domain/money";
import { SHOP_ENABLED } from "@backend/config/features";
import { LEGAL } from "@/lib/legal";
import { DocHead, Mail, Toc, headings } from "../doc-head";

export const metadata = { title: "Terms and conditions" };

const SECTIONS: [string, string][] = [
  ["about", "About these terms"],
  ["words", "Words we use"],
  ["service", "What Dailie provides"],
  ["accounts", "Accounts and eligibility"],
  ["plans", "Plans, trial and billing"],
  ["lapse", "Cancellation and lapsed plans"],
  ["client-money", "Payments between editors and clients"],
  ["clients", "Clients and review links"],
  ["shop", "The shop"],
  ["content", "Your content"],
  ["use", "Acceptable use"],
  ["watermarks", "Watermarks and the limits of protection"],
  ["ours", "Our intellectual property"],
  ["availability", "Availability, changes and support"],
  ["termination", "Suspension and termination"],
  ["disclaimers", "Disclaimers"],
  ["liability", "Limitation of liability"],
  ["indemnity", "Indemnity"],
  ["law", "Governing law and disputes"],
  ["changes", "Changes to these terms"],
  ["contact", "Contact and grievances"],
];

export default function Terms() {
  const h = headings(SECTIONS);
  return (
    <>
      <DocHead kicker="Terms and conditions" title="Terms and conditions of use">
        <p>
          These terms are the agreement between you and Dailie for the use of dailie.si, the portfolio sites hosted on it, the editor dashboard and the client review links. Please read them carefully. By creating an account, opening a review link or otherwise using Dailie,
          you agree to them.
        </p>
      </DocHead>
      <Toc items={SECTIONS} />

      {h(0)}
      <p>
        Dailie (&ldquo;Dailie&rdquo;, &ldquo;we&rdquo;, &ldquo;us&rdquo;, &ldquo;our&rdquo;) is an online service available at <a href={LEGAL.site}>{LEGAL.site}</a>, operated by {LEGAL.operator}, an individual based in India. Dailie is not yet a registered company; until it is, {LEGAL.operator} is the
        person you contract with under these terms.
      </p>
      <p>
        These terms apply together with our <Link href="/legal/privacy">Privacy policy</Link>, <Link href="/legal/refunds">Refund and cancellation policy</Link> and <Link href="/legal/shipping">Shipping and delivery policy</Link>. If you do not agree with these terms, please do not use
        Dailie.
      </p>

      {h(1)}
      <ul>
        <li>
          <strong>Editor</strong> (also &ldquo;creator&rdquo;): a person who signs up for Dailie to run a portfolio site, deliver work to clients or sell digital products. Editors are our customers.
        </li>
        <li>
          <strong>Client</strong>: a person or business an editor works for, who reviews, approves, pays for or downloads work through a private review link the editor shares.
        </li>
        <li>
          <strong>Visitor</strong>: anyone who views an editor&rsquo;s portfolio site or contacts an editor through it.
        </li>
        <li>
          <strong>Content</strong>: anything uploaded to or entered into Dailie, including videos, images, text, notes, client details and invoices.
        </li>
        <li>
          <strong>Plan</strong>: the paid subscription an editor holds with Dailie.
        </li>
      </ul>

      {h(2)}
      <p>Dailie is software for video editors. Depending on the plan, it provides:</p>
      <ul>
        <li>a portfolio website at a Dailie address (for example yourname.dailie.si) or, on eligible plans, a custom domain, built from one of our templates;</li>
        <li>private review links on which clients watch watermarked previews, leave timestamped notes, compare versions and approve work;</li>
        <li>invoicing for one-time projects, monthly retainers and open tabs, with payment collected into the editor&rsquo;s own payment account;</li>
        <li>release of the full-quality file to the client once the editor&rsquo;s invoice for it is paid, or once it falls within a paid retainer month; and</li>
        <li>a dashboard to manage all of the above.</li>
      </ul>
      <p>
        Dailie is a tool. We do not provide editing services, we do not employ or represent editors, we do not set or guarantee their prices or the quality of their work, and we are not an agent of either the editor or the client.
      </p>

      {h(3)}
      <ul>
        <li>You must be at least 18 years old and able to enter into a binding contract under Indian law to create an account.</li>
        <li>You must give accurate information when you sign up and keep it up to date, including the business details that appear on your invoices.</li>
        <li>You are responsible for keeping access to your email account and your Dailie sign-in secure, and for everything done through your account. Tell us at once at <Mail to={LEGAL.support} /> if you think someone else has accessed it.</li>
        <li>One account is for one editor or studio. You may not sell, transfer or share your account.</li>
        <li>If you use Dailie on behalf of a business, you confirm that you are authorised to accept these terms for it.</li>
      </ul>

      {h(4)}
      <p>Dailie is offered on the following monthly plans. Prices are in Indian rupees.</p>
      <dl className="lg-facts">
        {PLANS.map((p) => (
          <div key={p.key}>
            <dt>{p.name}</dt>
            <dd>
              {formatINR(p.price)} per month. {p.features.map((f, i) => (i ? f[0].toLowerCase() + f.slice(1) : f)).join(", ")}.
            </dd>
          </div>
        ))}
      </dl>
      <ul>
        <li>
          <strong>Free trial.</strong> Every new account starts with 14 days of the Pro plan at no charge. No card or payment details are needed for the trial. At the end of the trial nothing is charged automatically: to keep using paid features, you choose a plan and pay for it.
        </li>
        <li>
          <strong>Billing.</strong> Plans are billed monthly in advance through Razorpay, our payment processor, as a recurring subscription. By subscribing you authorise Razorpay to charge your chosen payment method at the start of each monthly billing period until you cancel. Payment is
          handled by Razorpay on its own pages; we never see or store your card or bank details.
        </li>
        <li>
          <strong>Taxes.</strong> Prices are as shown on our <Link href="/pricing">pricing page</Link>. Any taxes that apply to your purchase are shown before you pay.
        </li>
        <li>
          <strong>Failed payments.</strong> If a renewal payment fails, Razorpay may retry it. If it still cannot be collected, your plan becomes inactive and is treated as lapsed (see the next section).
        </li>
        <li>
          <strong>Price changes.</strong> We may change plan prices. We will tell you by email at least 30 days before a new price applies to you, and it will apply from your next billing period after that notice. If you do not agree, you can cancel before it takes effect.
        </li>
        <li>
          <strong>Refunds.</strong> Refunds of plan payments are covered by our <Link href="/legal/refunds">Refund and cancellation policy</Link>.
        </li>
      </ul>

      {h(5)}
      <p>
        You can cancel your plan at any time from Settings in your dashboard. Cancellation stops future charges; your plan stays active until the end of the period you have already paid for. If a plan ends, whether because you cancelled, a payment failed or a trial ran out:
      </p>
      <ul>
        <li>your portfolio site is paused and shows a holding page instead of your work;</li>
        <li>you cannot start new deliveries or use features that need an active plan;</li>
        <li>your clients keep access to work they have already paid for, through their existing links, so they are never locked out of files because of your billing; and</li>
        <li>we keep your account, content and files for at least 90 days so you can renew or export them. After that we may delete them, and we will email you before we do.</li>
      </ul>
      <p>You can also delete your account and everything in it at any time from Settings, as described in our <Link href="/legal/privacy">Privacy policy</Link>.</p>

      {h(6)}
      <p className="lg-key">Dailie is not a party to any agreement between an editor and their client, and does not collect, hold or pass on money that clients pay to editors.</p>
      <ul>
        <li>
          Clients pay editors directly: online through the editor&rsquo;s own Razorpay account connected to Dailie, or by UPI, bank transfer or any other method the editor agrees with the client, which the editor then records in Dailie. Money paid online goes straight from the
          client to the editor&rsquo;s Razorpay account. We take no commission on it.
        </li>
        <li>
          The editor alone is responsible for the work they deliver, their prices, the content of their invoices, collecting payment, refunds to their clients, disputes with their clients, and any taxes (including GST) they owe or must charge. Dailie does not give tax or legal
          advice.
        </li>
        <li>
          An editor who connects a Razorpay account is bound by Razorpay&rsquo;s own terms for that account and is the merchant of record for payments their clients make. Disputes, chargebacks and refunds on those payments are between the client, the editor and Razorpay.
        </li>
        <li>
          Questions about a piece of work, an invoice from an editor or a refund of a payment made to an editor should be raised with that editor. We will help where the problem is with Dailie itself, for example a file that will not unlock after a confirmed payment.
        </li>
      </ul>

      {h(7)}
      <p>If you are a client using a review link an editor has sent you:</p>
      <ul>
        <li>The link is private to you. Do not share it. Links expire (by default after 90 days) and the editor can replace or revoke them at any time.</li>
        <li>Previews are watermarked, lower-resolution copies. The full-quality file becomes available to download once the editor&rsquo;s invoice for it is paid, or immediately on approval when it falls within a retainer month that has already been paid.</li>
        <li>Approving a version tells the editor that version is final. An approved version cannot be replaced; further changes are handled by the editor as new work.</li>
        <li>For open-tab projects you will be asked to accept a short statement before you see the work. It records that Dailie only provides the tools and is not responsible for the arrangement between you and your editor.</li>
        <li>Your use of a review link is subject to these terms, including the acceptable use rules below.</li>
      </ul>

      {h(8)}
      {SHOP_ENABLED ? (
        <p>
          Editors on eligible plans can sell digital products from their site. The editor is the seller; the buyer contracts with the editor, pays the editor through the editor&rsquo;s own Razorpay account, and receives a download link by email. The editor is responsible for the
          products they sell, their descriptions, their licences and any refunds.
        </p>
      ) : (
        <p>
          A shop for editors to sell digital products (such as LUTs, presets and project templates) from their sites is coming soon and is not open yet. When it opens, the editor will be the seller of each product and the buyer&rsquo;s contract will be with the editor; we will update
          these terms before then.
        </p>
      )}

      {h(9)}
      <ul>
        <li>You keep all rights in the content you upload. Dailie does not claim ownership of it.</li>
        <li>
          You give us a non-exclusive, worldwide, royalty-free licence to host, store, copy, process (for example to render watermarked previews, posters and web copies), transmit and display your content, only as needed to provide Dailie to you and to the people you share it
          with, and for as long as it is stored with us.
        </li>
        <li>You confirm that you own or have permission to use everything you upload, including footage, music, fonts and likenesses, and that your content does not break any law or anyone else&rsquo;s rights.</li>
        <li>Editors may show the templates and features of Dailie in their own marketing. We may show public portfolio sites as examples of Dailie only with the editor&rsquo;s permission.</li>
      </ul>

      {h(10)}
      <p>You agree not to:</p>
      <ul>
        <li>upload, share or sell anything unlawful, infringing, obscene, defamatory, hateful, or that exploits or harms anyone, including minors;</li>
        <li>try to bypass watermarks, access controls, download limits or payment checks, or to access another person&rsquo;s account, files or data;</li>
        <li>use Dailie to collect payment for anything other than the creative services and digital products you actually provide;</li>
        <li>upload malware, or probe, scan, overload or disrupt our systems, or scrape them except through features we provide;</li>
        <li>use Dailie to send spam or unsolicited messages, or impersonate any person or business; or</li>
        <li>use Dailie in breach of any law that applies to you, including the Information Technology Act, 2000 and the rules made under it.</li>
      </ul>
      <p>We may remove content or restrict access that we reasonably believe breaks these rules, and will tell you why unless the law or a safety concern prevents it.</p>

      {h(11)}
      <p>
        Previews carry a visible watermark rendered into the video itself, and full-quality files are only released through short-lived, signed download links. These measures make leaked previews far less useful, but no technology can prevent someone from recording their screen.
        Dailie does not guarantee that content cannot be copied, and is not responsible for misuse of content by the people an editor chooses to share it with.
      </p>

      {h(12)}
      <p>
        Dailie, its software, templates, design, brand names and logos belong to us or our licensors. These terms give you the right to use Dailie as offered, not any ownership in it. You may not copy, resell or reverse engineer Dailie or its templates except where the law allows
        it.
      </p>

      {h(13)}
      <ul>
        <li>We work to keep Dailie available and your data safe, but we do not promise that it will be uninterrupted or error free. We may need to pause it for maintenance, security or reasons outside our control.</li>
        <li>We improve Dailie continuously and may add, change or remove features. If we remove a feature that is a main part of your paid plan, we will tell you in advance.</li>
        <li>
          Support is by email at <Mail to={LEGAL.support} />. We aim to reply within two business days.
        </li>
        <li>Dailie depends on third-party services (listed in our Privacy policy). Their outages can affect Dailie, and we are not responsible for them.</li>
      </ul>

      {h(14)}
      <ul>
        <li>You may stop using Dailie and delete your account at any time.</li>
        <li>
          We may suspend or close an account, or remove a site, if it seriously or repeatedly breaks these terms, if required by law, or to protect clients, visitors or Dailie from harm or fraud. Where reasonable we will warn you first and give you a chance to fix the problem and to
          export your data.
        </li>
        <li>While an account is suspended, its site is unavailable. We will still try to make sure clients can reach files they have already paid for, unless the law or the reason for suspension prevents it.</li>
        <li>Sections that by their nature should continue after the account ends (including content licences needed to finish deletion, payments due, disclaimers, liability, indemnity and governing law) continue.</li>
      </ul>

      {h(15)}
      <p>
        To the extent the law allows, Dailie is provided &ldquo;as is&rdquo; and &ldquo;as available&rdquo;, without warranties of any kind, whether express or implied, including fitness for a particular purpose. We do not warrant the work, conduct or payments of any editor or
        client.
      </p>

      {h(16)}
      <p>To the extent the law allows:</p>
      <ul>
        <li>we are not liable for indirect or consequential losses, including lost profits, lost business, lost clients or lost data you could have kept a copy of; and</li>
        <li>our total liability to you for all claims relating to Dailie is limited to the amount you paid us for your plan in the three months before the event giving rise to the claim.</li>
      </ul>
      <p>Nothing in these terms limits liability that cannot be limited by law, including for fraud.</p>

      {h(17)}
      <p>
        If you are an editor, you agree to compensate us for reasonable losses and costs (including legal fees) arising from claims by your clients, buyers or anyone else about your content, your work, your dealings with your clients or your breach of these terms or the law.
      </p>

      {h(18)}
      <p>
        These terms are governed by the laws of India. Please contact us first: most problems can be settled quickly by email, and our grievance process is described below. If a dispute cannot be resolved that way, it will be subject to the exclusive jurisdiction of the
        competent courts in India.
      </p>

      {h(19)}
      <p>
        We may update these terms as Dailie changes or the law requires. The date at the top of this page shows when they last changed. For significant changes we will email editors at least 15 days before they take effect. Continuing to use Dailie after that means you accept the
        updated terms.
      </p>

      {h(20)}
      <p>
        For anything about these terms, write to <Mail to={LEGAL.support} />. Complaints and grievances can be sent to our Grievance Officer, {LEGAL.operator}, at <Mail to={LEGAL.founder} />. We acknowledge grievances within 48 hours and aim to resolve them within 15 days. More ways
        to reach us are on our <Link href="/legal/contact">Contact page</Link>.
      </p>
    </>
  );
}

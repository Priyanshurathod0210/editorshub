import Link from "next/link";
import { SHOP_ENABLED } from "@backend/config/features";
import { LEGAL } from "@/lib/legal";
import { DocHead, Mail, Toc, headings } from "../doc-head";

export const metadata = { title: "Shipping and delivery" };

const SECTIONS: [string, string][] = [
  ["nothing-physical", "Nothing is shipped"],
  ["plans", "Delivery of your plan"],
  ["work", "Delivery of work to clients"],
  ["shop", "Digital products"],
  ["problems", "If something doesn't arrive"],
];

export default function Shipping() {
  const h = headings(SECTIONS);
  return (
    <>
      <DocHead kicker="Shipping and delivery policy" title="Shipping and delivery">
        <p>Dailie is an online service. Everything it provides is delivered digitally, over the internet, to your account or your email. This page explains what is delivered, how and when.</p>
      </DocHead>
      <Toc items={SECTIONS} />

      {h(0)}
      <p>
        Dailie does not sell or ship physical goods. There are no shipping charges, no delivery addresses and no courier partners. The only &ldquo;address&rdquo; we deliver to is your email address and your Dailie account. Delivery is available anywhere you can access the internet.
      </p>

      {h(1)}
      <ul>
        <li>
          <strong>Free trial.</strong> Your account, dashboard and 14 days of the Pro plan are available immediately after you sign up and confirm your email address.
        </li>
        <li>
          <strong>Paid plans.</strong> A plan is activated as soon as Razorpay confirms your payment, normally within a few minutes. Razorpay sends a payment receipt to your email, and the plan shows as active under Settings in your dashboard.
        </li>
        <li>
          <strong>Renewals.</strong> Each monthly renewal continues your service without interruption once the payment is confirmed.
        </li>
        <li>
          <strong>Your site.</strong> Your portfolio site is live at your Dailie address the moment you publish it. A custom domain goes live once its DNS records are set up and verified, which depends on your domain provider and can take up to 48 hours.
        </li>
      </ul>

      {h(2)}
      <p>Editors use Dailie to deliver their own work to their clients. Delivery happens through the client&rsquo;s private review link:</p>
      <ul>
        <li>The editor sends the client a private link by email. It works immediately and stays valid for 90 days by default, or until the editor replaces it.</li>
        <li>
          When the editor uploads a version, Dailie renders a watermarked preview for the client to review. This normally takes a few minutes, longer for long or very large files, and the preview appears on the link as soon as it is ready.
        </li>
        <li>
          The full-quality file is released on the review link as soon as payment for it is confirmed: when the editor&rsquo;s invoice is paid online, when the editor records a payment made another way, or on approval if it is covered by a paid retainer month. The client downloads it
          from the link; each download uses a fresh, short-lived secure link.
        </li>
        <li>Clients keep access to work they have paid for, even if the editor&rsquo;s plan later lapses, for as long as their link is valid. If a link has expired, the editor can send a new one.</li>
      </ul>
      <p>The timing of the work itself (when an editor delivers a cut or a final file) is agreed between the editor and the client, not by Dailie.</p>

      {h(3)}
      {SHOP_ENABLED ? (
        <p>
          When you buy a digital product from an editor&rsquo;s shop, a download link is emailed to you as soon as your payment is confirmed, normally within minutes. The link is valid for 7 days and allows up to 5 downloads. The product is sold by the editor.
        </p>
      ) : (
        <p>
          Editors&rsquo; shops for digital products are coming soon and nothing can be bought from them yet. When they open, products will be delivered as a download link emailed to the buyer as soon as payment is confirmed, and we will update this page with the details.
        </p>
      )}

      {h(4)}
      <ul>
        <li>If your plan is not active within 1 hour of a successful payment, or an expected email has not arrived, check your spam folder and then write to <Mail to={LEGAL.support} /> with your account email and, if you have it, the Razorpay payment ID.</li>
        <li>If you are a client and a file has not unlocked after your payment was confirmed, contact your editor, or write to us and we will look into it.</li>
        <li>We aim to resolve delivery problems within 2 business days. If a paid service cannot be delivered, our <Link href="/legal/refunds">Refund and cancellation policy</Link> applies.</li>
      </ul>
    </>
  );
}

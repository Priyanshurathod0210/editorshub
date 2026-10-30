import type { Metadata } from "next";
import Link from "next/link";
import { MarketingFooter, MarketingNav, PricingCards, startCta } from "@/components/marketing";
import { HeroFilm } from "@/components/landing/hero-film";
import { BillingScrub } from "@/components/landing/billing-scrub";
import { FeatureIndex } from "@/components/landing/feature-index";
import { TemplateCarousel } from "@/components/landing/template-carousel";
import { ProximityType } from "@/components/landing/proximity-type";
import { EarlyAccess } from "@/components/landing/early-access";
import { Words } from "@/components/motion/words";
import { SmoothScroll } from "@/components/motion/smooth-scroll";
import { Cursor } from "@/components/motion/cursor";
import { TEMPLATES } from "@/templates/registry";
import "@/components/landing/landing.css";

const PROOF = [
  ["Signatures", "Every Razorpay payment signature is verified on our server."],
  ["Amounts", "Totals are re-checked against Razorpay, never taken from the browser."],
  ["Masters", "Stored privately and only ever served through short-lived signed links."],
  ["Audit", "Every unlock is written to a log you can read."],
];

const TITLE = "Dailie · portfolio and client delivery for video editors";
const DESCRIPTION =
  "A portfolio site that looks like yours, plus watermarked review, timestamped comments, invoices and paid unlocks for every client.";
const SITE_URL = (process.env.NEXT_PUBLIC_APP_URL ?? "https://dailie.si").replace(/\/$/, "");
const SHARE_IMAGE = { url: "/og.png", width: 1200, height: 630, alt: "Dailie: portfolio and client delivery for video editors", type: "image/png" };

// Homepage only: editor sites (/s/[site]) set their own, so the Dailie card never leaks onto them.
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: "/" },
  openGraph: { type: "website", url: "/", siteName: "Dailie", title: TITLE, description: DESCRIPTION, images: [SHARE_IMAGE] },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION, images: [{ url: SHARE_IMAGE.url, alt: SHARE_IMAGE.alt }] },
};

export default function Home() {
  const cta = startCta();
  return (
    <div className="lp">
      <SmoothScroll />
      <Cursor />
      <MarketingNav />
      <main>
        {/* the opening shot: hero → record dot → review player → six chapters */}
        <div id="delivery" className="lp-anchor" />
        <HeroFilm cta={cta.on ? { href: "#early-access", label: cta.label } : undefined} />

        {/* manifesto, lit word by word as you read */}
        <section className="lp-manifesto">
          <div className="lp-wrap">
            <p className="lp-kicker">Why Dailie</p>
            <Words
              as="p"
              className="lp-manifesto-t"
              text="Most editors still deliver finals over WhatsApp, chase payments in DMs and hope nobody screen-records the preview. Dailie is the desk between the cut and the payment: one link for the client, one rule for the money."
            />
          </div>
        </section>

        <BillingScrub />

        {/* everything at the desk */}
        <section className="lp-features">
          <div className="lp-wrap">
            <div className="lp-features-head">
              <p className="lp-kicker">The desk</p>
              <h2 className="lp-h2">
                Everything between <em>export and paid.</em>
              </h2>
            </div>
            <FeatureIndex />
          </div>
        </section>

        <TemplateCarousel templates={TEMPLATES} />

        {/* trust, stated plainly */}
        <section className="lp-proof">
          <div className="lp-wrap lp-proof-in">
            <h2 className="lp-h2 lp-proof-h">
              Strict about money. <em>Careful with masters.</em>
            </h2>
            <dl className="lp-proof-list">
              {PROOF.map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section className="lp-pricing" id="pricing">
          <div className="lp-wrap">
            <div className="lp-pricing-head">
              <div>
                <p className="lp-kicker">Pricing</p>
                <h2 className="lp-h2">
                  Simple monthly plans. <em>Your client money is yours.</em>
                </h2>
              </div>
              <p className="lp-lede">Clients pay straight into your own Razorpay account. We never hold your money and take no cut. Every plan starts with 14 days of Pro, no card needed.</p>
            </div>
            <PricingCards />
          </div>
        </section>

        {/* while early access is on (EARLY_ACCESS), the way in */}
        {cta.on && <EarlyAccess />}

        <section className="lp-close">
          <div className="lp-wrap">
            <ProximityType text="Send tonight’s cut." className="lp-close-h" />
            <div className="lp-close-row">
              <p className="lp-lede">Your portfolio, your clients and your invoices in one place. Set up in an afternoon.</p>
              <div className="lp-close-cta">
                <Link href={cta.on ? "#early-access" : "/signup"} className="btn btn-primary lp-btn-lg" data-cursor="snap">
                  {cta.label}
                </Link>
                <Link href="/pricing" className="btn btn-secondary lp-btn-lg" data-cursor="snap">
                  Compare plans
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>
      <MarketingFooter />
    </div>
  );
}

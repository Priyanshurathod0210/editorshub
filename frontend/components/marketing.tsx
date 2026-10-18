import Link from "next/link";
import { RecordWordmark, SundownMark } from "@/components/wordmark";
import { Glass } from "@/components/glass/glass";
import { Icon } from "@/components/icons/icon";
import { formatINR } from "@backend/domain/money";
import { SHOP_ENABLED } from "@backend/config/features";
import { CUSTOM_DOMAINS_OPEN } from "@backend/domain/custom-domain";
import { LEGAL, LEGAL_PAGES } from "@/lib/legal";
import { env } from "@backend/config/env";
import { MarketingNavBar } from "@/components/marketing-nav";
import "./marketing.css";

/**
 * Where "get started" buttons go. While early access is on (EARLY_ACCESS,
 * migration 0009) they lead to the request form on the landing page instead
 * of sign-up. Server components only: the flag is a server variable.
 */
export function startCta() {
  return env.earlyAccess()
    ? { on: true, href: "/#early-access", label: "Request early access", short: "Get early access" }
    : { on: false, href: "/signup", label: "Create your site", short: "Get started" };
}

export function MarketingNav() {
  const cta = startCta();
  return <MarketingNavBar cta={{ href: cta.href, label: cta.short }} />;
}

export function MarketingFooter() {
  const cta = startCta();
  const cols = [
    { h: "Product", l: [["Client delivery", "/#delivery"], ["Templates", "/#templates"], ["Pricing", "/pricing"]] },
    { h: "Templates", l: [["Timecode", "/demo/timecode"], ["Contact Sheet", "/demo/contact-sheet"], ["Broadcast", "/demo/broadcast"], ["Keyframe", "/demo/keyframe"]] },
    { h: "Account", l: [["Sign in", "/login"], cta.on ? ["Early access", cta.href] : ["Create your site", "/signup"]] },
    { h: "Legal", l: LEGAL_PAGES.map((p) => [p.short, p.href]) },
  ];
  return (
    <footer className="mk-foot">
      <div className="mk-foot-in">
        <div className="mk-foot-brand">
          <SundownMark size={36} />
          <p>Portfolio and client delivery for video editors.</p>
        </div>
        {cols.map((c) => (
          <div key={c.h}>
            <p className="mk-foot-h">{c.h}</p>
            <ul>
              {c.l.map(([label, href]) => (
                <li key={href}>
                  <Link href={href}>{label}</Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="mk-foot-word" aria-hidden="true">
        <RecordWordmark />
      </div>
      <div className="mk-foot-legal">
        <span>
          © {new Date().getFullYear()} Dailie, operated by {LEGAL.operator}. Made in India.
        </span>
        <span>Cut. Review. Paid. Unlocked.</span>
      </div>
    </footer>
  );
}

export const PLANS = [
  {
    key: "portfolio",
    name: "Portfolio",
    price: 14900,
    blurb: "A site that looks like yours, not a template.",
    features: ["All portfolio templates", "Your own web address", "Contact form to your inbox", "5 GB storage"],
  },
  {
    key: "studio",
    name: "Studio",
    price: 29900,
    blurb: SHOP_ENABLED ? "Your own domain and a shop for your presets." : "Your own domain, more room, and the shop when it opens.",
    features: ["Everything in Portfolio", CUSTOM_DOMAINS_OPEN ? "Custom domain" : "Custom domain (coming soon)", SHOP_ENABLED ? "Shop for LUTs, presets, templates" : "Shop for LUTs, presets, templates (coming soon)", "25 GB storage"],
  },
  {
    key: "pro",
    name: "Pro",
    price: 119900,
    featured: true,
    blurb: "Replace WhatsApp and Drive with a proper delivery desk.",
    features: ["Everything in Studio", "Watermarked review links", "Frame-accurate client notes", "One-time, retainer and open-tab billing", "Invoices and paid unlocks", "250 GB storage"],
  },
];

/** The rate card: three glass panels; Pro carries the record light. */
export function PricingCards() {
  const cta = startCta();
  return (
    <div className="mk-rates">
      {PLANS.map((p, i) => (
        <Glass key={p.key} className={`mk-rate ${p.featured ? "is-featured" : ""}`} radius={22} strength={26} bezel={22}>
          <div className="mk-rate-top">
            <span className="mk-rate-n tabular">{String(i + 1).padStart(2, "0")}</span>
            <p className="mk-rate-name">{p.name}</p>
            {p.featured && <span className="mk-rate-flag">Most editors</span>}
          </div>
          <p className="mk-rate-blurb">{p.blurb}</p>
          <p className="mk-rate-price">
            <span className="tabular">{formatINR(p.price)}</span>
            <small>/month</small>
          </p>
          <ul>
            {p.features.map((f) => (
              <li key={f}>
                <Icon name="approve" size={15} />
                {f}
              </li>
            ))}
          </ul>
          <Link href={cta.href} className={`btn ${p.featured ? "btn-primary" : "btn-secondary"} mk-rate-btn`} data-cursor="snap">
            {cta.on ? cta.label : "Start 14-day trial"}
          </Link>
        </Glass>
      ))}
    </div>
  );
}

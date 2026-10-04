import Link from "next/link";
import { Wordmark } from "@/components/wordmark";
import { formatINR } from "@backend/domain/money";

export function MarketingNav() {
  return (
    <header className="sticky top-0 z-40 border-b border-hairline bg-canvas/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between px-4 md:px-8">
        <Link href="/">
          <Wordmark />
        </Link>
        <nav className="hidden items-center gap-7 text-[14px] font-medium text-ink md:flex">
          <Link href="/#delivery" className="hover:text-body">
            Client delivery
          </Link>
          <Link href="/#templates" className="hover:text-body">
            Templates
          </Link>
          <Link href="/pricing" className="hover:text-body">
            Pricing
          </Link>
        </nav>
        <div className="flex items-center gap-2">
          <Link href="/login" className="btn btn-secondary hidden sm:inline-flex">
            Sign in
          </Link>
          <Link href="/signup" className="btn btn-primary">
            Get started
          </Link>
        </div>
      </div>
    </header>
  );
}

export function MarketingFooter() {
  const cols = [
    { h: "Product", l: [["Client delivery", "/#delivery"], ["Templates", "/#templates"], ["Pricing", "/pricing"]] },
    { h: "Templates", l: [["Timecode", "/demo/timecode"], ["Contact Sheet", "/demo/contact-sheet"], ["Broadcast", "/demo/broadcast"]] },
    { h: "Account", l: [["Sign in", "/login"], ["Create your site", "/signup"]] },
    { h: "Legal", l: [["Terms", "/legal/terms"], ["Privacy", "/legal/privacy"]] },
  ];
  return (
    <footer className="border-t border-hairline bg-canvas">
      <div className="mx-auto grid max-w-[1200px] gap-10 px-4 py-16 md:grid-cols-5 md:px-8">
        <div>
          <Wordmark />
          <p className="mt-3 max-w-[22ch] text-[14px] text-body">Portfolio and client delivery for video editors.</p>
        </div>
        {cols.map((c) => (
          <div key={c.h}>
            <p className="text-[14px] font-semibold">{c.h}</p>
            <ul className="mt-3 space-y-2 text-[14px] text-body">
              {c.l.map(([label, href]) => (
                <li key={href}>
                  <Link href={href} className="hover:text-ink">
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="mx-auto max-w-[1200px] px-4 pb-10 text-[13px] text-muted md:px-8">© {new Date().getFullYear()} Dailies. Made in India.</div>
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
    blurb: "Your own domain and a shop for your presets.",
    features: ["Everything in Portfolio", "Custom domain", "Shop for LUTs, presets, templates", "25 GB storage"],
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

export function PricingCards() {
  return (
    <div className="grid gap-4 md:grid-cols-3">
      {PLANS.map((p) => (
        <div key={p.key} className={`${p.featured ? "card-dark" : "card"} flex flex-col p-8`}>
          <div className="flex items-center justify-between">
            <p className="text-[18px] font-semibold">{p.name}</p>
            {p.featured && <span className="badge bg-white/10 text-white">Most editors</span>}
          </div>
          <p className={`mt-2 text-[14px] ${p.featured ? "text-on-dark-soft" : "text-body"}`}>{p.blurb}</p>
          <p className="mt-6">
            <span className="display-lg">{formatINR(p.price)}</span>
            <span className={p.featured ? "text-on-dark-soft" : "text-body"}> /month</span>
          </p>
          <ul className={`mt-6 flex-1 space-y-2.5 text-[14px] ${p.featured ? "text-on-dark-soft" : "text-body"}`}>
            {p.features.map((f) => (
              <li key={f} className="flex gap-2">
                <span className={p.featured ? "text-white" : "text-ink"}>✓</span>
                {f}
              </li>
            ))}
          </ul>
          <Link href="/signup" className={`btn mt-8 ${p.featured ? "bg-white text-ink hover:bg-canvas-soft" : "btn-primary"}`}>
            Start 14-day trial
          </Link>
        </div>
      ))}
    </div>
  );
}

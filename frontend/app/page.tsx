import Link from "next/link";
import { MarketingFooter, MarketingNav, PricingCards } from "@/components/marketing";
import { RecordWordmark, SUNDOWN } from "@/components/wordmark";
import { SundownHero } from "@/components/landing/sundown-hero";
import { DeskReel } from "@/components/landing/desk-reel";
import { WatermarkWipe } from "@/components/landing/watermark-wipe";
import { TemplateStrip } from "@/components/landing/template-strip";
import { Scrub } from "@/templates/motion";
import { TEMPLATES } from "@/templates/registry";
import "@/components/landing/landing.css";

// Three billing types, one unlock rule. `cuts` are positions on the month (0–1)
// and `paid` is where the money lands; cuts left of it unlock when the
// playhead crosses it.
const BILLING = [
  {
    name: "One-time",
    body: "A single project. Approval issues the invoice automatically; the master unlocks when it's paid.",
    rule: "unlock = invoice paid",
    cuts: [0.16, 0.34],
    paid: 0.52,
  },
  {
    name: "Monthly retainer",
    body: "The client pays the month up front on autopay. Approved cuts unlock instantly, with your rules for extra videos and unused ones.",
    rule: "unlock = approved in a paid month",
    cuts: [0.2, 0.38, 0.55, 0.74],
    paid: 0.04,
  },
  {
    name: "Open tab",
    body: "No fixed count. Price each video as you share it, then bundle any of them into one invoice whenever you like.",
    rule: "unlock = batch invoice paid",
    cuts: [0.12, 0.27, 0.45, 0.6],
    paid: 0.8,
  },
];

const PROOF = [
  "Payment signatures verified on our server",
  "Amounts checked against Razorpay, never the browser",
  "Masters stored privately, never public URLs",
  "Every unlock written to an audit log",
];

export default function Home() {
  return (
    <div className="lp">
      <MarketingNav tone="dark" />
      <main>
        {/* 01 — hero */}
        <section className="lp-hero">
          <SundownHero />
          <Scrub className="lp-hero-type">
            <p className="lp-eyebrow lp-in" style={{ ["--i" as string]: 0 }}>
              <span>01</span> For video editors
            </p>
            <h1 className="lp-hero-word lp-in" style={{ ["--i" as string]: 1 }}>
              <RecordWordmark live />
            </h1>
            <div className="lp-hero-meta">
              <p className="lp-hero-line lp-in" style={{ ["--i" as string]: 2 }}>
                Stop delivering on WhatsApp and Drive. <em>Send the day&apos;s cut properly.</em>
              </p>
              <div className="lp-hero-side lp-in" style={{ ["--i" as string]: 3 }}>
                <p>A portfolio that looks like yours, and a delivery desk: watermarked previews, notes on the exact frame, invoices, and masters that unlock only when you&apos;re paid.</p>
                <div className="lp-hero-cta">
                  <Link href="/signup" className="btn lp-btn-sun">
                    Start free for 14 days
                  </Link>
                  <Link href="/demo/timecode" className="lp-textlink">
                    See a sample site ↗
                  </Link>
                </div>
              </div>
            </div>
          </Scrub>
          <div className="lp-scrollcue" aria-hidden="true">
            <span>Scroll to set the sun</span>
            <i />
          </div>
        </section>

        {/* 02 — the delivery loop, pinned */}
        <DeskReel />

        {/* 03 — watermark */}
        <section className="lp-paper lp-wm-sec">
          <div className="lp-wrap lp-split">
            <Scrub className="lp-split-copy">
              <p className="lp-eyebrow">
                <span>03</span> Burned in, not laid on top
              </p>
              <h2 className="lp-h2">
                The watermark is <em>in the pixels.</em>
              </h2>
              <p className="lp-lede">
                Previews are re-rendered on our servers with the client&apos;s name drifting across the frame and a burned-in timecode. There&apos;s no overlay to delete and no file to right-click. Drag across the frame to see what unlocks.
              </p>
              <pre className="lp-code">
                {`drawtext  "ACME · PREVIEW · NOT FOR DISTRIBUTION"
          x = w - mod(t*55, w + text_w)
drawtext  %{pts:hms}      # every frame is identifiable
scale     720p · 2.5 Mbps  # masters never leave storage`}
              </pre>
            </Scrub>
            <div className="lp-split-media">
              <WatermarkWipe />
              <ul className="lp-proof">
                {PROOF.map((x, i) => (
                  <li key={x}>
                    <span>{String(i + 1).padStart(2, "0")}</span>
                    {x}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* 04 — billing: three tracks, one rule */}
        <section className="lp-paper lp-billing">
          <div className="lp-wrap">
            <p className="lp-eyebrow">
              <span>04</span> Three ways clients pay
            </p>
            <h2 className="lp-h2 lp-billing-h">
              One-off jobs, retainers, and the client who <em>&ldquo;isn&apos;t sure yet&rdquo;.</em>
            </h2>
            <p className="lp-lede">They all run on one rule: a cut unlocks when its invoice is paid, or straight away if it falls inside a paid retainer month. Scroll the month and watch it.</p>
            <Scrub className="lp-tracks">
              <div className="lp-track-row lp-ruler-row" aria-hidden="true">
                <span />
                <div className="lp-ruler">
                  {["Wk 1", "Wk 2", "Wk 3", "Wk 4"].map((w) => (
                    <span key={w}>{w}</span>
                  ))}
                </div>
              </div>
              {BILLING.map((b, i) => (
                <div key={b.name} className="lp-track-row">
                  <div className="lp-track-copy">
                    <span className="lp-track-n">{String.fromCharCode(65 + i)}</span>
                    <div>
                      <p className="lp-track-name">{b.name}</p>
                      <p className="lp-track-body">{b.body}</p>
                      <code className="lp-rule">{b.rule}</code>
                    </div>
                  </div>
                  <div className="lp-track" aria-hidden="true">
                    <span className="lp-track-paid" style={{ ["--at" as string]: b.paid }}>
                      ₹ paid
                    </span>
                    {b.cuts.map((c, j) => (
                      <span key={c} className="lp-cut" style={{ ["--at" as string]: c, ["--un" as string]: Math.max(c + 0.06, b.paid) }}>
                        <b>{String(j + 1).padStart(2, "0")}</b>
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </Scrub>
          </div>
        </section>

        {/* 05 — templates, a sideways film strip */}
        <TemplateStrip templates={TEMPLATES} />

        {/* 06 — pricing */}
        <section className="lp-paper lp-pricing">
          <div className="lp-wrap">
            <div className="lp-pricing-head">
              <div>
                <p className="lp-eyebrow">
                  <span>06</span> Pricing
                </p>
                <h2 className="lp-h2">
                  Simple monthly plans. <em>Your client money is yours.</em>
                </h2>
              </div>
              <p className="lp-lede">Clients pay straight into your own Razorpay account. We never hold your money and take no cut. Every plan starts with 14 days of Pro, no card needed.</p>
            </div>
            <PricingCards />
          </div>
        </section>

        {/* close — the sun comes back up */}
        <Scrub as="section" className="lp-close">
          <svg className="lp-close-mark" viewBox="0 0 64 64" aria-hidden="true">
            <defs>
              <clipPath id="lp-horizon">
                <rect width="64" height="37.4" />
              </clipPath>
            </defs>
            <g clipPath="url(#lp-horizon)">
              <path className="lp-close-sun" d={SUNDOWN.sun} />
            </g>
            {SUNDOWN.lines.map((l, i) => (
              <line key={l.y} className="lp-close-line" style={{ ["--i" as string]: i }} x1={l.x1} x2={l.x2} y1={l.y} y2={l.y} strokeWidth={SUNDOWN.stroke} strokeLinecap="round" />
            ))}
          </svg>
          <div className="lp-wrap lp-close-in">
            <h2 className="lp-close-h">
              Send tonight&apos;s cut <em>properly.</em>
            </h2>
            <div className="lp-hero-cta">
              <Link href="/signup" className="btn lp-btn-sun">
                Create your site
              </Link>
              <Link href="/pricing" className="lp-textlink">
                Compare plans ↗
              </Link>
            </div>
          </div>
        </Scrub>
      </main>
      <MarketingFooter />
    </div>
  );
}

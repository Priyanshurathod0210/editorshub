import Link from "next/link";
import { MarketingFooter, MarketingNav, PricingCards } from "@/components/marketing";
import { DeviceMockup } from "@/components/device-mockup";
import { TEMPLATES } from "@/templates/registry";

const STEPS = [
  ["Upload", "Drop your export. We burn a moving watermark into a 720p preview."],
  ["Review", "Your client pauses on a frame and types the note right there."],
  ["Revise", "Upload v2. Notes stay pinned to the version they were about."],
  ["Approve", "One click from the client marks the cut final."],
  ["Get paid", "UPI, cards or netbanking, straight into your Razorpay."],
  ["Unlock", "The full-quality master unlocks the second payment clears."],
];

const BILLING = [
  {
    name: "One-time",
    body: "A single project. Approval issues the invoice automatically; the master unlocks when it's paid.",
    rule: "unlock = invoice paid",
  },
  {
    name: "Monthly retainer",
    body: "The client pays the month up front on autopay. Approved cuts unlock instantly, with your rules for extra videos and unused ones.",
    rule: "unlock = approved in a paid month",
  },
  {
    name: "Open tab",
    body: "No fixed count. Price each video as you share it, then bundle any of them into one invoice whenever you like.",
    rule: "unlock = batch invoice paid",
  },
];

export default function Home() {
  return (
    <div className="bg-canvas">
      <MarketingNav />
      <main>
        <section className="relative overflow-hidden px-4 pb-24 pt-20 md:pt-28">
          <div className="pointer-events-none absolute inset-x-0 top-0 h-[640px] bg-[radial-gradient(60%_60%_at_50%_0%,var(--color-sky-light)_0%,var(--color-sky-mid)_35%,transparent_75%)] opacity-70" />
          <div className="relative mx-auto max-w-[900px] text-center">
            <span className="badge">For video editors</span>
            <h1 className="display-mega mt-5">Stop delivering on WhatsApp and Drive.</h1>
            <p className="mx-auto mt-5 max-w-[620px] text-[18px] leading-relaxed text-body">
              A portfolio that looks like yours, and a proper delivery desk: watermarked previews, notes on the exact frame, invoices, and full-quality files that unlock only when you&apos;re paid.
            </p>
            <div className="mt-8 flex justify-center gap-3">
              <Link href="/signup" className="btn btn-primary">
                Start free for 14 days
              </Link>
              <Link href="/demo/timecode" className="btn btn-secondary">
                See a sample site
              </Link>
            </div>
          </div>
          <div className="relative mt-16 px-2">
            <DeviceMockup />
          </div>
        </section>

        <section id="delivery" className="border-t border-hairline px-4 py-24">
          <div className="mx-auto max-w-[1200px]">
            <p className="caption-upper text-body">Client delivery</p>
            <h2 className="display-lg mt-3 max-w-[720px]">From first cut to paid master, in one link.</h2>
            <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {STEPS.map(([t, b], i) => (
                <div key={t} className="card p-5">
                  <div className="flex items-center gap-3">
                    <span className="grid h-8 w-8 place-items-center rounded-[8px] bg-surface-strong font-mono text-[13px]">{i + 1}</span>
                    <p className="text-[16px] font-semibold">{t}</p>
                  </div>
                  <p className="mt-3 text-[15px] text-body">{b}</p>
                </div>
              ))}
            </div>
            <div className="mt-6 grid gap-4 lg:grid-cols-2">
              <div className="card-dark p-8">
                <p className="text-[18px] font-semibold">The watermark is in the pixels.</p>
                <p className="mt-2 text-[15px] text-on-dark-soft">
                  Previews are re-rendered on our servers with the client&apos;s name drifting across the frame and a burned-in timecode. There&apos;s no overlay to delete and no file to right-click.
                </p>
                <pre className="mt-6 overflow-x-auto rounded-[12px] bg-surface-dark-elevated p-5 font-mono text-[13px] leading-relaxed text-on-dark-soft">
                  {`drawtext  "ACME · PREVIEW · NOT FOR DISTRIBUTION"
          x = w - mod(t*55, w + text_w)
drawtext  %{pts:hms}      # every frame is identifiable
scale     720p · 2.5 Mbps  # masters never leave storage`}
                </pre>
              </div>
              <div className="card p-8">
                <p className="text-[18px] font-semibold">Links that expire, downloads that re-check.</p>
                <p className="mt-2 text-[15px] text-body">
                  Every client gets one private link to all their work with you. It can expire or be revoked, and every download is re-verified against the paid invoice and served through a 60-second link.
                </p>
                <ul className="mt-6 space-y-3 text-[15px]">
                  {["Payment signatures verified on our server", "Amount checked against Razorpay, never the browser", "Masters stored privately, never public URLs", "Every unlock written to an audit log"].map((x) => (
                    <li key={x} className="flex gap-3">
                      <span className="text-success">✓</span>
                      {x}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>

        <section className="border-t border-hairline bg-canvas-soft px-4 py-24">
          <div className="mx-auto max-w-[1200px]">
            <p className="caption-upper text-body">Three ways clients pay</p>
            <h2 className="display-lg mt-3 max-w-[760px]">One-off jobs, retainers, and the client who &ldquo;isn&apos;t sure yet&rdquo;.</h2>
            <p className="mt-4 max-w-[640px] text-[16px] text-body">They all run on one rule: a cut unlocks when its invoice is paid, or straight away if it falls inside a paid retainer month.</p>
            <div className="mt-12 grid gap-4 md:grid-cols-3">
              {BILLING.map((b) => (
                <div key={b.name} className="card flex flex-col p-6">
                  <p className="text-[18px] font-semibold">{b.name}</p>
                  <p className="mt-2 flex-1 text-[15px] text-body">{b.body}</p>
                  <code className="mt-6 rounded-[8px] bg-surface-dark px-3 py-2 font-mono text-[12px] text-white">{b.rule}</code>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="templates" className="border-t border-hairline px-4 py-24">
          <div className="mx-auto max-w-[1200px]">
            <p className="caption-upper text-body">Portfolio templates</p>
            <h2 className="display-lg mt-3 max-w-[760px]">Templates that don&apos;t look like templates.</h2>
            <p className="mt-4 max-w-[640px] text-[16px] text-body">Each one is its own design system with hand-built motion. You choose a palette and typeface from a curated set, so your site always looks considered.</p>
            <div className="mt-12 grid gap-4 md:grid-cols-3">
              {TEMPLATES.map((t) => (
                <Link key={t.key} href={`/demo/${t.key}`} className="card group overflow-hidden transition-shadow hover:shadow-soft">
                  <div className="flex aspect-[16/10] items-end p-5" style={{ background: t.palettes[0].bg, color: t.palettes[0].fg }}>
                    <div>
                      <p className="text-[40px] leading-none" style={{ color: t.palettes[0].accent }}>
                        {t.name}
                      </p>
                      <div className="mt-3 flex gap-1.5">
                        {t.palettes.map((p) => (
                          <span key={p.key} className="h-3 w-3 rounded-full border border-black/10" style={{ background: p.accent }} />
                        ))}
                      </div>
                    </div>
                  </div>
                  <div className="p-5">
                    <p className="text-[16px] font-semibold">{t.tagline}</p>
                    <p className="mt-1 text-[14px] text-body">{t.description}</p>
                    <p className="link mt-3 text-[14px]">Open sample site →</p>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>

        <section className="border-t border-hairline px-4 py-24">
          <div className="mx-auto max-w-[1200px]">
            <p className="caption-upper text-body">Pricing</p>
            <h2 className="display-lg mt-3">Simple monthly plans. Your client money is yours.</h2>
            <p className="mt-4 max-w-[640px] text-[16px] text-body">Clients pay straight into your own Razorpay account. We never hold your money and take no cut.</p>
            <div className="mt-12">
              <PricingCards />
            </div>
          </div>
        </section>

        <section className="px-4 py-24 text-center">
          <h2 className="display-lg">Send your next cut properly.</h2>
          <Link href="/signup" className="btn btn-primary mt-8">
            Create your site
          </Link>
        </section>
      </main>
      <MarketingFooter />
    </div>
  );
}

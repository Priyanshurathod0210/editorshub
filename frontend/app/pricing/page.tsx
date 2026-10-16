import { MarketingFooter, MarketingNav, PricingCards } from "@/components/marketing";

export const metadata = { title: "Pricing" };

const FAQ = [
  ["Do you take a cut of what my clients pay?", "No. Clients pay into your own Razorpay account. Your plan is the only thing you pay us."],
  ["What happens if I stop paying for my plan?", "Your site is paused and you can't start new deliveries, but clients keep access to everything they've already paid for. Nothing is deleted for 90 days."],
  ["Can clients download without paying?", "No. Until the invoice is paid (or the retainer month is), they only ever see a watermarked 1080p preview rendered on our servers."],
  ["What about screen recording?", "No tool can stop someone recording their screen. The burned-in, moving watermark with their name on it is what makes a recording useless to them."],
  ["How big can my files be?", "Pro includes 250 GB of storage. Masters upload straight to storage from your browser, so large exports don't time out."],
  ["Is GST handled?", "You can add your GSTIN and a tax line to invoices. Talk to your accountant about what applies to you."],
];

export default function PricingPage() {
  return (
    <div className="bg-canvas">
      <MarketingNav />
      <main className="px-4 pb-24 pt-36 md:px-8">
        <div className="mx-auto max-w-[1300px]">
          <div className="grid items-end gap-6 md:grid-cols-[1.3fr_1fr]">
            <div>
              <p className="text-[13px] font-medium text-muted">Pricing</p>
              <h1 className="display-xl mt-4">
                Pay for the desk, <em>keep every rupee</em> your clients send.
              </h1>
            </div>
            <p className="max-w-[440px] text-[17px] text-body">Every plan starts with 14 days of Pro, no card needed. Clients pay into your own Razorpay; we take no cut.</p>
          </div>
          <div className="mt-14">
            <PricingCards />
          </div>
          <div className="mt-28 grid gap-8 md:grid-cols-[1fr_2fr]">
            <h2 className="display-md">Questions, <em>answered.</em></h2>
            <div className="divide-y divide-hairline border-y border-hairline-strong">
              {FAQ.map(([q, a]) => (
                <details key={q} className="group py-5">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-6 text-[16px] font-medium text-ink">
                    {q}
                    <span aria-hidden="true" className="grid size-8 flex-none place-items-center rounded-full bg-white/5 text-[18px] font-normal text-body transition-transform duration-500 group-open:rotate-45">+</span>
                  </summary>
                  <p className="mt-3 max-w-[60ch] text-[15px] leading-relaxed text-body">{a}</p>
                </details>
              ))}
            </div>
          </div>
        </div>
      </main>
      <MarketingFooter />
    </div>
  );
}

import { MarketingFooter, MarketingNav, PricingCards } from "@/components/marketing";

export const metadata = { title: "Pricing" };

const FAQ = [
  ["Do you take a cut of what my clients pay?", "No. Clients pay into your own Razorpay account. Your plan is the only thing you pay us."],
  ["What happens if I stop paying for my plan?", "Your site is paused and you can't start new deliveries, but clients keep access to everything they've already paid for. Nothing is deleted for 90 days."],
  ["Can clients download without paying?", "No. Until the invoice is paid (or the retainer month is), they only ever see a watermarked 720p preview rendered on our servers."],
  ["What about screen recording?", "No tool can stop someone recording their screen. The burned-in, moving watermark with their name on it is what makes a recording useless to them."],
  ["How big can my files be?", "Pro includes 250 GB of storage. Masters upload straight to storage from your browser, so large exports don't time out."],
  ["Is GST handled?", "You can add your GSTIN and a tax line to invoices. Talk to your accountant about what applies to you."],
];

export default function PricingPage() {
  return (
    <div className="bg-canvas">
      <MarketingNav />
      <main className="px-4 py-20">
        <div className="mx-auto max-w-[1200px]">
          <div className="text-center">
            <h1 className="display-xl">Pricing</h1>
            <p className="mx-auto mt-4 max-w-[560px] text-[17px] text-body">Every plan starts with 14 days of Pro, no card needed.</p>
          </div>
          <div className="mt-14">
            <PricingCards />
          </div>
          <div className="mx-auto mt-24 max-w-[760px]">
            <h2 className="display-md">Questions</h2>
            <div className="mt-6 divide-y divide-hairline border-y border-hairline">
              {FAQ.map(([q, a]) => (
                <details key={q} className="group py-5">
                  <summary className="flex cursor-pointer list-none items-center justify-between text-[16px] font-semibold">
                    {q}
                    <span className="text-body transition-transform group-open:rotate-45">+</span>
                  </summary>
                  <p className="mt-3 text-[15px] text-body">{a}</p>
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

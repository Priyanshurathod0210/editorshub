import { MarketingFooter, MarketingNav } from "@/components/marketing";

export default function LegalLayout({ children }: LayoutProps<"/legal">) {
  return (
    <div className="bg-canvas">
      <MarketingNav />
      <main className="mx-auto max-w-[720px] px-4 pb-24 pt-32 text-[16px] leading-relaxed text-body [&_h1]:font-display [&_h1]:text-[36px] [&_h1]:font-semibold [&_h1]:leading-[1.1] [&_h1]:tracking-[-0.03em] [&_h1]:[font-stretch:125%] [&_h1]:text-ink [&_h2]:mt-10 [&_h2]:text-[20px] [&_h2]:font-semibold [&_h2]:text-ink [&_li]:mt-2 [&_p]:mt-4 [&_ul]:mt-4 [&_ul]:list-disc [&_ul]:pl-5">
        <p className="!mt-0 mb-6 rounded-[12px] bg-warning/10 px-4 py-3 text-[14px] text-warning ring-1 ring-inset ring-warning/25">Draft for launch. Have a lawyer review this before taking real customers.</p>
        {children}
      </main>
      <MarketingFooter />
    </div>
  );
}

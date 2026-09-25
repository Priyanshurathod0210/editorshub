import { MarketingFooter, MarketingNav } from "@/components/marketing";

export default function LegalLayout({ children }: LayoutProps<"/legal">) {
  return (
    <div className="bg-canvas">
      <MarketingNav />
      <main className="mx-auto max-w-[720px] px-4 py-16 text-[16px] leading-relaxed text-body [&_h1]:text-[36px] [&_h1]:font-semibold [&_h1]:leading-[1.15] [&_h1]:tracking-[-1.08px] [&_h1]:text-ink [&_h2]:mt-10 [&_h2]:text-[20px] [&_h2]:font-semibold [&_h2]:text-ink [&_li]:mt-2 [&_p]:mt-4 [&_ul]:mt-4 [&_ul]:list-disc [&_ul]:pl-5">
        <p className="!mt-0 mb-6 rounded-[8px] bg-[#fff7ed] px-4 py-3 text-[14px] text-warning">Draft for launch. Have a lawyer review this before taking real customers.</p>
        {children}
      </main>
      <MarketingFooter />
    </div>
  );
}

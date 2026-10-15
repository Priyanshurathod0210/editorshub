import { MarketingFooter, MarketingNav } from "@/components/marketing";
import { LEGAL } from "@/lib/legal";
import { LegalNav } from "./legal-nav";
import "./legal.css";

/** Every policy: the index of policies beside a readable column, and who runs Dailie under it. */
export default function LegalLayout({ children }: LayoutProps<"/legal">) {
  return (
    <div className="bg-canvas">
      <MarketingNav />
      <div className="lg">
        <aside className="lg-side">
          <LegalNav />
        </aside>
        <main className="lg-doc" id="main">
          {children}
          <footer className="lg-sign">
            <p>
              Dailie (<a href={LEGAL.site}>dailie.si</a>) is operated by {LEGAL.operator}, an individual based in India. Questions about any of these policies:{" "}
              <a href={`mailto:${LEGAL.support}`}>{LEGAL.support}</a>.
            </p>
          </footer>
        </main>
      </div>
      <MarketingFooter />
    </div>
  );
}

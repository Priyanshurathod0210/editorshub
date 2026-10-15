import Link from "next/link";
import { Wordmark } from "@/components/wordmark";
import { LEGAL_PAGES } from "@/lib/legal";
import { Aperture } from "./aperture";
import "./auth.css";

/** Sign in and sign up: the form, and on wide screens a lens in characters beside it (aperture.tsx). */
export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="au">
      <div className="au-side">
        <header className="au-head">
          <Link href="/" aria-label="Dailie home">
            <Wordmark />
          </Link>
        </header>
        <main className="au-main" id="main">
          <div className="au-form">{children}</div>
        </main>
        <footer className="au-foot">
          {LEGAL_PAGES.map((p) => (
            <Link key={p.href} href={p.href}>
              {p.short}
            </Link>
          ))}
          <Link href="/pricing">Pricing</Link>
          <span>Made for video editors</span>
        </footer>
      </div>
      <aside className="au-panel" aria-hidden="true">
        <Aperture />
        <div className="au-panel-copy">
          <p className="au-panel-h">
            Send the cut. Get the notes. <em>Get paid.</em>
          </p>
        </div>
      </aside>
    </div>
  );
}

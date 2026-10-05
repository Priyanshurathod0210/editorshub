import Link from "next/link";
import { Wordmark } from "@/components/wordmark";
import { Horizon } from "./horizon";
import "./auth.css";

/** Sign in and sign up: the form, and on wide screens the sun going down beside it. */
export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="au">
      <div className="au-side">
        <header className="au-head">
          <Link href="/" aria-label="Dailies home">
            <Wordmark />
          </Link>
        </header>
        <main className="au-main" id="main">
          <div className="au-form">{children}</div>
        </main>
        <footer className="au-foot">
          <Link href="/legal/terms">Terms</Link>
          <Link href="/legal/privacy">Privacy</Link>
          <Link href="/pricing">Pricing</Link>
          <span>Made for video editors</span>
        </footer>
      </div>
      <aside className="au-panel" aria-hidden="true">
        <Horizon />
        <p className="au-panel-top">
          <i />
          Review · Approve · Get paid
        </p>
        <div className="au-panel-copy">
          <p className="au-panel-h">
            Send the cut. Get the notes. <em>Get paid.</em>
          </p>
        </div>
      </aside>
    </div>
  );
}

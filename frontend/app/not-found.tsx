import Link from "next/link";
import { Wordmark } from "@/components/wordmark";
import { SetSun } from "@/components/error-panel";
import "./(auth)/auth.css";

export const metadata = { title: "Not found" };

export default function NotFound() {
  return (
    <div className="au-ob">
      <header className="au-head">
        <Link href="/" aria-label="Dailies home">
          <Wordmark />
        </Link>
      </header>
      <main className="au-calm" id="main">
        <SetSun />
        <p className="au-calm-k">404</p>
        <h1 className="au-calm-h">This page isn&apos;t here</h1>
        <p className="au-calm-b">The link may be old, or the site may have moved to a new address.</p>
        <div className="au-calm-acts">
          <Link href="/" className="btn btn-primary">
            Go to Dailies
          </Link>
        </div>
      </main>
    </div>
  );
}

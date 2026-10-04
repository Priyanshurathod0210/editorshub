import Link from "next/link";
import { Wordmark } from "@/components/wordmark";

export const metadata = { title: "Not found" };

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col bg-canvas-soft">
      <header className="flex h-16 items-center px-6">
        <Link href="/">
          <Wordmark />
        </Link>
      </header>
      <main className="mx-auto max-w-md flex-1 px-4 py-24 text-center">
        <p className="caption-upper text-body">404</p>
        <h1 className="display-md mt-2">This page isn&apos;t here</h1>
        <p className="mt-2 text-[15px] text-body">The link may be old, or the site may have moved to a new address.</p>
        <Link href="/" className="btn btn-primary mt-6">
          Go to Dailies
        </Link>
      </main>
    </div>
  );
}

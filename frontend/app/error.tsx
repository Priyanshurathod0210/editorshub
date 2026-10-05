"use client";

import Link from "next/link";
import { ErrorPanel } from "@/components/error-panel";
import { Wordmark } from "@/components/wordmark";

export default function Error({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <div className="au-ob">
      <header className="au-head">
        <Link href="/" aria-label="Dailies home">
          <Wordmark />
        </Link>
      </header>
      <ErrorPanel error={error} retry={retry} />
    </div>
  );
}

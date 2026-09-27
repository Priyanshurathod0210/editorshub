"use client";

import Link from "next/link";
import { useEffect } from "react";

/** Shared body for error boundaries on platform surfaces (DESIGN.md styling). */
export function ErrorPanel({ error, retry, home = "/" }: { error: Error & { digest?: string }; retry: () => void; home?: string }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <div className="mx-auto max-w-md py-24 text-center">
      <p className="caption-upper text-body">Something went wrong</p>
      <h1 className="display-sm mt-2">We couldn&apos;t load this page</h1>
      <p className="mt-2 text-[14px] text-body">It&apos;s been logged. Try again, and if it keeps happening, send us the reference below.</p>
      {error.digest && <p className="mt-3 font-mono text-[12px] text-muted">ref {error.digest}</p>}
      <div className="mt-6 flex justify-center gap-3">
        <button className="btn btn-primary" onClick={() => retry()}>
          Try again
        </button>
        <Link href={home} className="btn btn-secondary">
          Go back
        </Link>
      </div>
    </div>
  );
}

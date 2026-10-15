"use client";

import Link from "next/link";
import { useEffect } from "react";
import { reportClientError, type Boundary } from "@/lib/report-error";

/** The Sundown mark after sunset: the horizon strokes, and only a sliver of sun left above them. */
export function SetSun() {
  return (
    <svg viewBox="0 0 64 34" aria-hidden="true">
      <defs>
        <clipPath id="set-sun-sky">
          <rect width="64" height="14.2" />
        </clipPath>
        <radialGradient id="set-sun-glow">
          <stop offset="0" className="au-set-g0" />
          <stop offset="1" className="au-set-g1" />
        </radialGradient>
      </defs>
      <g clipPath="url(#set-sun-sky)">
        <ellipse cx="32" cy="15" rx="26" ry="11" fill="url(#set-sun-glow)" />
        <circle cx="32" cy="18" r="9.75" className="au-set-sun" />
      </g>
      <line x1="4" x2="60" y1="15" y2="15" strokeWidth="1.8" strokeLinecap="round" className="au-set-line" />
      <line x1="15" x2="49" y1="22" y2="22" strokeWidth="1.8" strokeLinecap="round" className="au-set-line" opacity="0.7" />
      <line x1="25" x2="39" y1="29" y2="29" strokeWidth="1.8" strokeLinecap="round" className="au-set-line" opacity="0.45" />
    </svg>
  );
}

/** Shared body for error boundaries on platform surfaces. Reports the error to the platform admin. */
export function ErrorPanel({ error, retry, home = "/", boundary = "root" }: { error: Error & { digest?: string }; retry: () => void; home?: string; boundary?: Boundary }) {
  useEffect(() => {
    console.error(error);
    reportClientError(error, boundary);
  }, [error, boundary]);
  return (
    <div className="au-calm" role="alert">
      <SetSun />
      <p className="au-calm-k">Something went wrong</p>
      <h1 className="au-calm-h">We couldn&apos;t load this page</h1>
      <p className="au-calm-b">It&apos;s been logged. Try again, and if it keeps happening, send us the reference below.</p>
      {error.digest && <p className="au-calm-ref">ref {error.digest}</p>}
      <div className="au-calm-acts">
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

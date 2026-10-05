import Link from "next/link";
import { RecordWordmark, SUNDOWN, Wordmark } from "@/components/wordmark";

/** Sign in / sign up: the form on paper, and on wide screens the sun going down beside it. */
export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="grid min-h-screen bg-canvas-soft lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      <div className="flex flex-col">
        <header className="flex h-16 items-center px-6">
          <Link href="/" aria-label="Dailies home">
            <Wordmark markClassName="text-sun" />
          </Link>
        </header>
        <main className="flex flex-1 items-start justify-center px-4 pb-24 pt-10 lg:items-center lg:pt-0">
          <div className="w-full max-w-[400px]">{children}</div>
        </main>
      </div>
      <aside className="relative hidden overflow-hidden bg-night text-paper lg:block" aria-hidden="true">
        <svg className="auth-sun absolute left-1/2 top-[44%] w-[70%] -translate-x-1/2 -translate-y-1/2" viewBox="0 0 64 64">
          <defs>
            <clipPath id="auth-horizon">
              <rect width="64" height="37.4" />
            </clipPath>
          </defs>
          <g clipPath="url(#auth-horizon)">
            <path d={SUNDOWN.sun} className="auth-sun-disc" />
          </g>
          {SUNDOWN.lines.map((l, i) => (
            <line key={l.y} x1={l.x1} x2={l.x2} y1={l.y} y2={l.y} strokeWidth={SUNDOWN.stroke} strokeLinecap="round" className="auth-sun-line" style={{ animationDelay: `${300 + i * 120}ms` }} />
          ))}
        </svg>
        <div className="absolute inset-x-10 bottom-10 flex items-end justify-between gap-6">
          <p className="max-w-[18ch] font-display text-[40px] leading-[0.95] tracking-[-0.02em]">
            Send the cut. Get the notes. <em className="text-sun">Get paid.</em>
          </p>
          <span className="text-[28px] text-on-dark-soft">
            <RecordWordmark />
          </span>
        </div>
      </aside>
    </div>
  );
}

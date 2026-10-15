import Link from "next/link";
import type { ReactNode } from "react";
import { RecordWordmark, SundownMark } from "@/components/wordmark";
import { Icon } from "@/components/icons/icon";

/**
 * The frame for the console's two doors: setting up an authenticator and
 * typing a code. Quiet and centred, one task per screen, like the sign-in
 * code screen. Nothing of the console shows until it is unlocked.
 */
export function GateShell({ email, children }: { email?: string | null; children: ReactNode }) {
  return (
    <div className="pa pa-gate">
      <header className="pa-top">
        <span className="flex items-center gap-4">
          <Link href="/dashboard" className="pa-brand" aria-label="Back to your dashboard">
            <SundownMark size={24} />
            <RecordWordmark />
          </Link>
          <span className="pa-role">
            <Icon name="lock" size={13} weight={2} /> Admin console
          </span>
        </span>
        <Link href="/dashboard" className="pa-out">
          My dashboard
        </Link>
      </header>
      <main className="pa-gate-main" id="main">
        {children}
      </main>
      {email && (
        <footer className="pa-gate-foot">
          Signed in as <b>{email}</b>
        </footer>
      )}
    </div>
  );
}

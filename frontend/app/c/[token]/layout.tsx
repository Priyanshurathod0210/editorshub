import Link from "next/link";
import type { Metadata } from "next";
import { resolvePortal } from "@backend/delivery/portal";
import { RecordWordmark, SundownMark, Wordmark } from "@/components/wordmark";
import { Character, characterCss } from "@/components/characters";
import { Glass } from "@/components/glass/glass";
import { Icon } from "@/components/icons/icon";
import { SetSun } from "@/components/error-panel";
import { LEGAL_PAGES } from "@/lib/legal";
import "./portal.css";

export const metadata: Metadata = { robots: { index: false, follow: false }, referrer: "no-referrer" };

const MESSAGES = {
  invalid: ["This link doesn't work", "Check you copied the whole link, or ask your editor to send it again."],
  expired: ["This link has expired", "For your security, review links expire. Ask your editor for a fresh one; your work and notes are all still there."],
  revoked: ["This link was replaced", "Your editor sent a newer link. Use the most recent email, or ask them to resend it."],
  suspended: ["This workspace is unavailable", "Please contact your editor directly."],
} as const;

export default async function PortalLayout({ children, params }: LayoutProps<"/c/[token]">) {
  const { token } = await params;
  const s = await resolvePortal(token);
  if ("error" in s) {
    const [title, body] = MESSAGES[s.error];
    return (
      <div className="pt-gone">
        <header className="au-head">
          <Wordmark />
        </header>
        <main className="au-calm" id="main">
          <SetSun />
          <p className="au-calm-k">Private link</p>
          <h1 className="au-calm-h">{title}</h1>
          <p className="au-calm-b">{body}</p>
        </main>
      </div>
    );
  }
  return (
    <div className="pt">
      <style>{characterCss}</style>
      <Glass as="header" className="pt-bar" radius={18} bezel={16} strength={20} blur={1.4} saturate={1.7}>
        <Link href={`/c/${token}`} className="pt-brand">
          <span className="pt-av" aria-hidden="true">
            {s.editor.avatar_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={s.editor.avatar_url} alt="" />
            ) : (
              <Character k={s.editor.character_key} size={26} />
            )}
          </span>
          <span className="min-w-0">
            <span className="pt-ed">{s.editor.display_name}</span>
            <span className="pt-for">For {s.client.name}</span>
          </span>
        </Link>
        <span className="pt-private">
          <Icon name="lock" size={14} />
          <span>Private link</span>
        </span>
      </Glass>
      <main className="pt-main" id="main">
        {children}
      </main>
      <footer className="pt-foot">
        <span>Private to you. Please don&apos;t share this link.</span>
        <nav className="pt-legal" aria-label="Policies">
          {LEGAL_PAGES.map((p) => (
            <a key={p.href} href={p.href} target="_blank" rel="noreferrer">
              {p.short}
            </a>
          ))}
        </nav>
        <a href="/" className="pt-credit" target="_blank" rel="noreferrer">
          Delivered with <SundownMark size={14} /> <RecordWordmark />
        </a>
      </footer>
    </div>
  );
}

import Link from "next/link";
import type { Metadata } from "next";
import { resolvePortal } from "@backend/delivery/portal";
import { RecordWordmark, SundownMark } from "@/components/wordmark";
import { Character, characterCss } from "@/components/characters";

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
      <div className="grid min-h-screen place-items-center bg-canvas-soft px-4">
        <div className="card max-w-md p-8 text-center">
          <p className="display-sm">{title}</p>
          <p className="mt-2 text-[14px] text-body">{body}</p>
        </div>
      </div>
    );
  }
  return (
    <div className="min-h-screen bg-canvas-soft">
      <style>{characterCss}</style>
      <header className="border-b border-hairline-strong bg-canvas">
        <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between px-4 md:px-8">
          <Link href={`/c/${token}`} className="flex items-center gap-3">
            {s.editor.avatar_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={s.editor.avatar_url} alt="" className="h-8 w-8 rounded-full object-cover" />
            ) : (
              <span className="grid h-8 w-8 place-items-center rounded-full bg-surface-strong text-ink">
                <Character k={s.editor.character_key} size={22} />
              </span>
            )}
            <span className="text-[15px] font-semibold">{s.editor.display_name}</span>
          </Link>
          <span className="text-[13px] text-body">for {s.client.name}</span>
        </div>
      </header>
      <main className="mx-auto max-w-[1200px] px-4 py-8 md:px-8">{children}</main>
      <footer className="mx-auto flex max-w-[1200px] items-center justify-between px-4 pb-10 text-[12px] text-muted md:px-8">
        <span>Private to you. Please don&apos;t share this link.</span>
        <span className="flex items-center gap-1 text-muted">
          Delivered with <SundownMark size={14} className="text-sun" /> <RecordWordmark className="text-[13px] text-ink" />
        </span>
      </footer>
    </div>
  );
}

import Link from "next/link";
import { RecordWordmark, SundownMark } from "@/components/wordmark";
import { Icon } from "@/components/icons/icon";

/** The console's top bar: brand, the two admin views, and the way back to the editor's own dashboard. */
export function AdminTop({ active, waiting }: { active: "platform" | "early-access"; waiting?: number }) {
  return (
    <header className="ad-top">
      <span className="flex items-center gap-4">
        <Link href="/admin" className="ad-brand" aria-label="Platform admin">
          <SundownMark size={24} />
          <RecordWordmark />
        </Link>
        <span className="ad-role">
          <Icon name="shield" size={13} weight={2} /> Platform admin
        </span>
      </span>
      <nav className="ad-nav" aria-label="Admin">
        <Link href="/admin" aria-current={active === "platform" ? "page" : undefined}>
          Platform
        </Link>
        <Link href="/admin/early-access" aria-current={active === "early-access" ? "page" : undefined}>
          Early access
          {!!waiting && <span className="ad-nav-n tabular">{waiting}</span>}
        </Link>
        <Link href="/dashboard" className="ad-out">
          My dashboard
        </Link>
      </nav>
    </header>
  );
}

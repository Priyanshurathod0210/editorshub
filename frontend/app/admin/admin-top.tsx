import Link from "next/link";
import { RecordWordmark, SundownMark } from "@/components/wordmark";
import { Icon } from "@/components/icons/icon";
import { lockConsole } from "./unlock/actions";

/** The console's top bar: brand, the admin views, Lock, and the way back to the editor's own dashboard. */
export function AdminTop({ active, waiting }: { active: "platform" | "early-access" | "team"; waiting?: number }) {
  return (
    <header className="pa-top">
      <span className="flex items-center gap-4">
        <Link href="/admin" className="pa-brand" aria-label="Platform admin">
          <SundownMark size={24} />
          <RecordWordmark />
        </Link>
        <span className="pa-role">
          <Icon name="shield" size={13} weight={2} /> Platform admin
        </span>
      </span>
      <nav className="pa-nav" aria-label="Admin">
        <Link href="/admin" aria-current={active === "platform" ? "page" : undefined}>
          Platform
        </Link>
        <Link href="/admin/early-access" aria-current={active === "early-access" ? "page" : undefined}>
          Early access
          {!!waiting && <span className="pa-nav-n tabular">{waiting}</span>}
        </Link>
        <Link href="/admin/team" aria-current={active === "team" ? "page" : undefined}>
          Team
        </Link>
        <form action={lockConsole} className="pa-lock">
          <button type="submit" title="Lock the console. The next opening asks for a code.">
            <Icon name="lock" size={13} weight={2} /> Lock
          </button>
        </form>
        <Link href="/dashboard" className="pa-out">
          My dashboard
        </Link>
      </nav>
    </header>
  );
}

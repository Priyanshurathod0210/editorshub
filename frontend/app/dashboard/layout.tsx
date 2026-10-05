import Link from "next/link";
import { requireEditor, planFor } from "@/server/auth";
import { RecordWordmark, SundownMark } from "@/components/wordmark";
import { ScrollProgress, TimecodeClock } from "@/components/dash/motion";
import { siteUrl } from "@backend/domain/tenant";
import { daysUntil } from "@/lib/time";
import { signOut } from "@/app/(auth)/actions";
import { NavLinks } from "./nav-links";
import "./dashboard.css";

const TRIAL_DAYS = 14;

export default async function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  const { supabase, editor, user } = await requireEditor();
  const [plan, needs, unread] = await Promise.all([
    planFor(editor.id),
    supabase.from("deliverables").select("id", { count: "exact", head: true }).eq("status", "changes_requested"),
    supabase.from("contact_messages").select("id", { count: "exact", head: true }).is("read_at", null),
  ]);
  const url = siteUrl(editor.slug, process.env.NEXT_PUBLIC_ROOT_DOMAIN ?? "localhost:3000", process.env.NEXT_PUBLIC_APP_URL ?? "");
  const trialDays = plan.sub.status === "trialing" && plan.sub.trial_ends_at ? daysUntil(plan.sub.trial_ends_at) : null;

  return (
    <div className="dash">
      <aside className="dash-side">
        <div className="dash-brand">
          <Link href="/dashboard" aria-label="Dailies overview" className="dash-brand-link">
            <SundownMark size={26} className="text-sun" />
            <RecordWordmark />
          </Link>
          <span className="dash-studio" title={editor.display_name}>
            {editor.display_name}
          </span>
        </div>
        <NavLinks counts={{ needs: needs.count ?? 0, unread: unread.count ?? 0 }} />
        <div className="dash-plan">
          <div className="dash-plan-row">
            <span className="caption-upper">Plan</span>
            <span className={`dash-plan-state ${plan.active ? "" : "is-off"}`}>{plan.active ? (trialDays !== null ? "Trial" : "Active") : "Inactive"}</span>
          </div>
          <p className="dash-plan-name">{plan.plan.name}</p>
          {trialDays !== null && (
            <div className="dash-trial" title={`${trialDays} days left in your trial`}>
              <i style={{ ["--k" as string]: Math.min(1, Math.max(0, (TRIAL_DAYS - trialDays) / TRIAL_DAYS)) }} />
              <span>{trialDays}d left</span>
            </div>
          )}
          <p className="dash-email" title={user.email ?? ""}>
            {user.email}
          </p>
          <form action={signOut}>
            <button className="dash-signout">Sign out</button>
          </form>
        </div>
      </aside>
      <div className="dash-main">
        <header className="dash-top">
          <span className="dash-tc">
            <i className="dash-rec" /> <TimecodeClock />
          </span>
          <div className="dash-top-right">
            <span className={`dash-live ${editor.published ? "is-live" : ""}`}>{editor.published ? "Live" : "Draft"}</span>
            <a href={url} target="_blank" rel="noreferrer" className="dash-url">
              {url.replace(/^https?:\/\//, "")} <span aria-hidden="true">↗</span>
            </a>
          </div>
          <ScrollProgress />
        </header>
        <main className="dash-page">{children}</main>
      </div>
    </div>
  );
}

import Link from "next/link";
import { requireEditor, planFor } from "@/server/auth";
import { RecordWordmark, SundownMark } from "@/components/wordmark";
import { Icon } from "@/components/icons/icon";
import { SideGlass, TopBar, LitSurfaces } from "@/components/dash/chrome";
import { CommandPalette } from "@/components/dash/command";
import { ReportButton, ReportDialog } from "@/components/dash/report";
import { siteUrl } from "@backend/domain/tenant";
import { daysUntil } from "@/lib/time";
import { signOut } from "@/app/(auth)/actions";
import { NavLinks, TabBar } from "./nav-links";
import "./dashboard.css";
import "./desk.css";

const TRIAL_DAYS = 14;

export default async function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  const { supabase, editor, user } = await requireEditor();
  const [plan, needs, unread, clients] = await Promise.all([
    planFor(editor.id),
    supabase.from("deliverables").select("id", { count: "exact", head: true }).eq("status", "changes_requested"),
    supabase.from("contact_messages").select("id", { count: "exact", head: true }).is("read_at", null),
    supabase.from("clients").select("id,name").eq("archived", false).order("name").limit(200),
  ]);
  const url = siteUrl(editor.slug, process.env.NEXT_PUBLIC_ROOT_DOMAIN ?? "localhost:3000", process.env.NEXT_PUBLIC_APP_URL ?? "");
  const trialDays = plan.sub.status === "trialing" && plan.sub.trial_ends_at ? daysUntil(plan.sub.trial_ends_at) : null;
  const counts = { needs: needs.count ?? 0, unread: unread.count ?? 0 };
  const initial = (editor.display_name.trim()[0] ?? "D").toUpperCase();

  return (
    <div className="dash">
      <SideGlass>
        <div className="dash-brand">
          <Link href="/dashboard" aria-label="Dailie overview" className="dash-brand-link">
            <SundownMark size={24} />
            <RecordWordmark />
          </Link>
        </div>
        <NavLinks counts={counts} />
        <div className="dash-foot">
          <ReportButton />
          <Link href="/dashboard/settings#plan" className="dash-plan">
            <span className="dash-plan-row">
              <span className="dash-plan-name">{plan.plan.name}</span>
              <span className={`dash-plan-state ${plan.active ? "" : "is-off"}`}>{plan.active ? (trialDays !== null ? "Trial" : "Active") : "Inactive"}</span>
            </span>
            {trialDays !== null && (
              <span className="dash-trial">
                <i style={{ ["--k" as string]: Math.min(1, Math.max(0, (TRIAL_DAYS - trialDays) / TRIAL_DAYS)) }} />
                <span>
                  {trialDays} {trialDays === 1 ? "day" : "days"} left
                </span>
              </span>
            )}
          </Link>
          <div className="dash-me">
            <span className="dash-avatar" aria-hidden="true">
              {initial}
            </span>
            <span className="dash-me-t">
              <span className="dash-me-name">{editor.display_name}</span>
              <span className="dash-me-mail" title={user.email ?? ""}>
                {user.email}
              </span>
            </span>
            <form action={signOut}>
              <button className="dash-icon-btn" aria-label="Sign out" title="Sign out">
                <Icon name="signout" size={17} />
              </button>
            </form>
          </div>
        </div>
      </SideGlass>
      <div className="dash-main">
        <TopBar site={url} published={editor.published} />
        <main className="dash-page" id="main">
          {children}
        </main>
      </div>
      <TabBar counts={counts} />
      <CommandPalette clients={clients.data ?? []} site={url} />
      <ReportDialog />
      <LitSurfaces root=".dash-page" selector=".card" />
    </div>
  );
}

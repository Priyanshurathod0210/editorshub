import Link from "next/link";
import { requireEditor, planFor } from "@/lib/auth";
import { Wordmark } from "@/components/wordmark";
import { siteUrl } from "@/lib/tenant";
import { signOut } from "@/app/(auth)/actions";
import { NavLinks } from "./nav-links";

export default async function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  const { editor, user } = await requireEditor();
  const plan = await planFor(editor.id);
  const url = siteUrl(editor.slug, process.env.NEXT_PUBLIC_ROOT_DOMAIN ?? "localhost:3000", process.env.NEXT_PUBLIC_APP_URL ?? "");
  const trialDays = plan.sub.status === "trialing" && plan.sub.trial_ends_at
    ? Math.max(0, Math.ceil((new Date(plan.sub.trial_ends_at).getTime() - Date.now()) / 86400000))
    : null;

  return (
    <div className="min-h-screen bg-canvas-soft md:flex">
      <aside className="border-b border-hairline-strong bg-canvas md:sticky md:top-0 md:flex md:h-screen md:w-60 md:flex-col md:border-b-0 md:border-r">
        <div className="flex h-16 items-center justify-between px-5">
          <Link href="/dashboard">
            <Wordmark />
          </Link>
        </div>
        <NavLinks />
        <div className="hidden space-y-3 border-t border-hairline p-4 md:block md:mt-auto">
          <div>
            <p className="caption-upper text-body">Plan</p>
            <p className="mt-1 text-[14px] font-medium">
              {plan.plan.name}
              {trialDays !== null && <span className="text-body"> · trial, {trialDays}d left</span>}
              {!plan.active && <span className="text-error-ink"> · inactive</span>}
            </p>
          </div>
          <p className="truncate text-[13px] text-body" title={user.email ?? ""}>
            {user.email}
          </p>
          <form action={signOut}>
            <button className="text-[13px] text-body hover:text-ink">Sign out</button>
          </form>
        </div>
      </aside>
      <div className="min-w-0 flex-1">
        <div className="flex h-14 items-center justify-end gap-3 border-b border-hairline-strong bg-canvas px-6">
          <span className={`badge badge-dot ${editor.published ? "badge-success" : ""}`}>{editor.published ? "Live" : "Draft"}</span>
          <a href={url} target="_blank" rel="noreferrer" className="font-mono text-[13px] text-body hover:text-ink">
            {url.replace(/^https?:\/\//, "")} ↗
          </a>
        </div>
        <main className="mx-auto max-w-[1100px] px-4 py-8 md:px-8">{children}</main>
      </div>
    </div>
  );
}

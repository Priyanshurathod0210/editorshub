import "server-only";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Editor, EditorSubscription, Plan } from "@/lib/types";
import { createAdminClient } from "@/lib/supabase/admin";

export async function getUser() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  return { supabase, user: data.user };
}

/** Signed-in editor with a tenant, or redirect. Uses the RLS client. */
export async function requireEditor() {
  const { supabase, user } = await getUser();
  if (!user) redirect("/login");
  const { data: editor } = await supabase.from("editors").select("*").eq("owner_id", user.id).maybeSingle<Editor>();
  if (!editor) redirect("/onboarding");
  return { supabase, user, editor };
}

export async function requirePlatformAdmin() {
  const { supabase, user } = await getUser();
  if (!user) redirect("/login");
  const { data } = await supabase.from("profiles").select("is_platform_admin").eq("id", user.id).single();
  if (!data?.is_platform_admin) redirect("/dashboard");
  return { supabase, user };
}

export type PlanState = {
  plan: Plan;
  sub: EditorSubscription;
  active: boolean;
  features: Plan["features"];
};

/**
 * The editor's platform plan. A lapsed plan never locks clients out of work
 * they've paid for (downloads keep working); it only blocks creating new
 * client-delivery work and hides the site. See DECISIONS.md D-08.
 */
export async function planFor(editorId: string): Promise<PlanState> {
  const admin = createAdminClient();
  const { data: sub } = await admin.from("editor_subscriptions").select("*").eq("editor_id", editorId).single<EditorSubscription>();
  const { data: plan } = await admin.from("plans").select("*").eq("key", sub?.plan_key ?? "portfolio").single<Plan>();
  const now = Date.now();
  const active =
    !!sub &&
    ((sub.status === "trialing" && !!sub.trial_ends_at && new Date(sub.trial_ends_at).getTime() > now) ||
      sub.status === "active" ||
      (sub.status === "cancelled" && !!sub.current_period_end && new Date(sub.current_period_end).getTime() > now));
  return { plan: plan!, sub: sub!, active, features: plan!.features };
}

export async function requireFeature(editorId: string, feature: keyof Plan["features"]) {
  const p = await planFor(editorId);
  if (!p.active || !p.features[feature]) {
    throw new Error(`Your plan doesn't include this. Upgrade in Settings → Plan.`);
  }
  return p;
}

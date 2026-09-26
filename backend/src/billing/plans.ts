import "server-only";
import { createAdminClient } from "../db/admin";
import type { EditorSubscription, Plan } from "../db/types";

export type PlanState = {
  plan: Plan;
  sub: EditorSubscription;
  active: boolean;
  features: Plan["features"];
};

/**
 * The editor's platform plan. A lapsed plan never locks clients out of work
 * they've paid for (downloads keep working); it only blocks creating new
 * client-delivery work and hides the site. See docs/DECISIONS.md D-13.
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

import "server-only";
import { redirect } from "next/navigation";
import { createClient } from "@/server/supabase";
import type { Editor } from "@backend/db/types";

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

// Plan logic lives in the backend; re-exported for the app.
export { planFor, requireFeature, type PlanState } from "@backend/billing/plans";

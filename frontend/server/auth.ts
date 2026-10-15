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

// The admin console's gate (team membership + authenticator code) is
// requireAdmin() in server/admin.ts.

// Plan logic lives in the backend; re-exported for the app.
export { planFor, requireFeature, type PlanState } from "@backend/billing/plans";

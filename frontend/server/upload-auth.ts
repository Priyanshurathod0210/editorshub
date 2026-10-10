import "server-only";
import { createClient } from "@/server/supabase";

/** The signed-in editor's id for upload routes, or null. Uses the RLS client. */
export async function uploadingEditor() {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { supabase, editorId: null, error: { message: "Sign in again.", status: 401 } } as const;
  const { data: editor } = await supabase.from("editors").select("id").eq("owner_id", auth.user.id).maybeSingle<{ id: string }>();
  if (!editor) return { supabase, editorId: null, error: { message: "No site yet.", status: 403 } } as const;
  return { supabase, editorId: editor.id, error: null } as const;
}

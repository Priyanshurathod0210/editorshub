import { NextResponse } from "next/server";
import { createClient } from "@/server/supabase";
import { exportEditorData } from "@backend/account/account";

/** Signed-in editor downloads everything we hold about their studio as JSON. */
export async function GET() {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return NextResponse.json({ error: "Sign in again." }, { status: 401 });
  const { data: editor } = await supabase.from("editors").select("id, slug").eq("owner_id", auth.user.id).maybeSingle();
  if (!editor) return NextResponse.json({ error: "No studio." }, { status: 404 });
  const data = await exportEditorData(editor.id);
  return new NextResponse(JSON.stringify({ account: { email: auth.user.email }, ...data }, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="dailies-${editor.slug}-${new Date().toISOString().slice(0, 10)}.json"`,
      "Cache-Control": "no-store",
    },
  });
}

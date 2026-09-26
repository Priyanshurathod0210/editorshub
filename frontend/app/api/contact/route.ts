import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@backend/db/admin";
import { clientIp, rateLimit } from "@backend/security/rate-limit";
import { notifyEditor } from "@backend/notifications/notify";

const body = z.object({
  editorId: z.string().uuid(),
  name: z.string().trim().min(1).max(100),
  email: z.string().trim().email().max(200),
  budget: z.string().trim().max(60).optional(),
  message: z.string().trim().min(5).max(4000),
  website: z.string().max(0).optional(), // honeypot: humans leave it empty
});

export async function POST(req: NextRequest) {
  if (!rateLimit(`contact:${clientIp(req.headers)}`, 5, 10 * 60_000)) {
    return NextResponse.json({ error: "Too many messages. Try again in a few minutes." }, { status: 429 });
  }
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Please fill in your name, a valid email and a message." }, { status: 400 });
  const d = parsed.data;
  const admin = createAdminClient();
  const { data: editor } = await admin.from("editors").select("id,published,suspended,display_name").eq("id", d.editorId).maybeSingle();
  if (!editor?.published || editor.suspended) return NextResponse.json({ error: "Not found." }, { status: 404 });
  const { error } = await admin.from("contact_messages").insert({ editor_id: editor.id, name: d.name, email: d.email.toLowerCase(), budget: d.budget || null, message: d.message });
  if (error) return NextResponse.json({ error: "Couldn't send. Try again." }, { status: 500 });
  await notifyEditor(editor.id, `New enquiry from ${d.name}`, [d.message.slice(0, 600), `Reply to: ${d.email}`], "/dashboard/messages").catch(() => {});
  return NextResponse.json({ ok: true });
}

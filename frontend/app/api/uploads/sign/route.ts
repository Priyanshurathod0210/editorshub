import { NextResponse, type NextRequest } from "next/server";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { createClient } from "@/server/supabase";
import { createAdminClient } from "@backend/db/admin";
import { planFor } from "@/server/auth";
import { assertWithinQuota } from "@backend/billing/storage-quota";

/**
 * Mints a one-shot signed upload URL. The browser uploads straight to
 * Supabase Storage, so large masters never pass through our server.
 * Ownership, plan and file-type checks happen here first.
 */
const PURPOSES = {
  avatar: { bucket: "public-assets", types: /^image\/(png|jpe?g|webp|gif)$/, max: 8 << 20 },
  thumbnail: { bucket: "public-assets", types: /^image\/(png|jpe?g|webp|gif)$/, max: 12 << 20 },
  "work-video": { bucket: "public-assets", types: /^video\/(mp4|webm|quicktime)$/, max: 20 << 20 },
  cover: { bucket: "public-assets", types: /^image\/(png|jpe?g|webp)$/, max: 12 << 20 },
  "shop-file": { bucket: "shop-files", types: /.*/, max: 2 * 1024 ** 3 },
  master: { bucket: "masters", types: /^video\/|^application\/octet-stream$/, max: 50 * 1024 ** 3 },
} as const;

const body = z.object({
  purpose: z.enum(Object.keys(PURPOSES) as [keyof typeof PURPOSES]),
  filename: z.string().min(1).max(200),
  contentType: z.string().max(100),
  size: z.number().int().positive(),
  deliverableId: z.string().uuid().optional(),
});

export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return NextResponse.json({ error: "Sign in again." }, { status: 401 });
  const { data: editor } = await supabase.from("editors").select("id").eq("owner_id", auth.user.id).maybeSingle();
  if (!editor) return NextResponse.json({ error: "No site yet." }, { status: 403 });

  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Bad upload request." }, { status: 400 });
  const { purpose, filename, contentType, size, deliverableId } = parsed.data;
  const rule = PURPOSES[purpose];
  if (!rule.types.test(contentType || "application/octet-stream")) {
    return NextResponse.json({ error: `That file type isn't allowed here (${contentType || "unknown"}).` }, { status: 400 });
  }
  if (size > rule.max) return NextResponse.json({ error: "That file is too large." }, { status: 400 });

  if (purpose === "master") {
    const plan = await planFor(editor.id);
    if (!plan.active || !plan.features.client_delivery) {
      return NextResponse.json({ error: "Client delivery needs the Pro plan." }, { status: 402 });
    }
    // RLS: returns a row only if this editor owns the deliverable.
    const { data: d } = await supabase.from("deliverables").select("id,status").eq("id", deliverableId ?? "").maybeSingle();
    if (!d) return NextResponse.json({ error: "Deliverable not found." }, { status: 404 });
    if (d.status === "approved") return NextResponse.json({ error: "This cut is already approved." }, { status: 409 });
  }

  // Every upload counts against the plan's storage.
  const quotaPlan = await planFor(editor.id);
  try {
    await assertWithinQuota(editor.id, quotaPlan.plan.storage_gb, size);
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 413 });
  }

  const ext = (filename.match(/\.([a-z0-9]{1,8})$/i)?.[1] ?? "bin").toLowerCase();
  const path = purpose === "master" ? `${editor.id}/${deliverableId}/${randomUUID()}.${ext}` : `${editor.id}/${purpose}/${randomUUID()}.${ext}`;

  const admin = createAdminClient();
  const { data, error } = await admin.storage.from(rule.bucket).createSignedUploadUrl(path);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const publicUrl = rule.bucket === "public-assets" ? admin.storage.from(rule.bucket).getPublicUrl(path).data.publicUrl : null;
  return NextResponse.json({ bucket: rule.bucket, path, token: data.token, publicUrl });
}

import { NextResponse, type NextRequest } from "next/server";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { planFor } from "@/server/auth";
import { uploadingEditor } from "@/server/upload-auth";
import { assertWithinQuota } from "@backend/billing/storage-quota";
import { payoutQrPrefix, portfolioSourcePrefix, storage, type Bucket } from "@backend/storage";
import { beginUpload } from "@backend/storage/uploads";
import { SHOP_ENABLED, SHOP_SOON_MESSAGE } from "@backend/config/features";

/**
 * Hands the browser a target for one upload. The browser then sends the file
 * straight to storage (Backblaze B2 or Supabase), so large masters never pass
 * through our server. Ownership, plan, file-type and quota checks happen here
 * first, and the server picks the path.
 */
const GB = 1024 ** 3;
const PURPOSES = {
  avatar: { bucket: "public-assets", types: /^image\/(png|jpe?g|webp|gif)$/, max: 8 << 20 },
  thumbnail: { bucket: "public-assets", types: /^image\/(png|jpe?g|webp|gif)$/, max: 12 << 20 },
  cover: { bucket: "public-assets", types: /^image\/(png|jpe?g|webp)$/, max: 12 << 20 },
  // Pictures and short loops a template's own settings ask for (frontend/templates/settings.ts).
  // Public and played as uploaded, so videos stay small.
  "site-image": { bucket: "public-assets", types: /^image\/(png|jpe?g|webp|gif)$/, max: 12 << 20 },
  "site-video": { bucket: "public-assets", types: /^video\/(mp4|webm)$/, max: 100 << 20 },
  // A CV or one-sheet a template links to.
  "site-file": { bucket: "public-assets", types: /^application\/pdf$/, max: 10 << 20 },
  // A portfolio video's original. It stays private; the worker turns it into
  // a web copy that the site plays (see backend/worker).
  "work-video": { bucket: "masters", types: /^video\/(mp4|quicktime|webm|x-matroska|x-m4v)$/, max: 10 * GB },
  "shop-file": { bucket: "shop-files", types: /.*/, max: 2 * GB },
  // The editor's own UPI QR. Private: only clients with a live portal link
  // see it, through a short signed link (see backend/src/domain/payout.ts).
  "payout-qr": { bucket: "masters", types: /^image\/(png|jpe?g|webp)$/, max: 4 << 20 },
  master: { bucket: "masters", types: /^video\/|^application\/octet-stream$/, max: 50 * GB },
} as const satisfies Record<string, { bucket: Bucket; types: RegExp; max: number }>;

const body = z.object({
  purpose: z.enum(Object.keys(PURPOSES) as [keyof typeof PURPOSES]),
  filename: z.string().min(1).max(200),
  contentType: z.string().max(100),
  size: z.number().int().positive(),
  deliverableId: z.string().uuid().optional(),
});

function sizeLabel(n: number) {
  return n >= GB ? `${n / GB} GB` : `${Math.round(n / 1024 ** 2)} MB`;
}

export async function POST(req: NextRequest) {
  const { supabase, editorId, error: authError } = await uploadingEditor();
  if (authError) return NextResponse.json({ error: authError.message }, { status: authError.status });

  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Bad upload request." }, { status: 400 });
  const { purpose, filename, size, deliverableId } = parsed.data;
  const contentType = parsed.data.contentType || "application/octet-stream";
  const rule = PURPOSES[purpose];
  if (!rule.types.test(contentType)) {
    return NextResponse.json({ error: `That file type isn't allowed here (${contentType}).` }, { status: 400 });
  }
  if (size > rule.max) return NextResponse.json({ error: `That file is too large. The limit here is ${sizeLabel(rule.max)}.` }, { status: 400 });

  if (purpose === "shop-file" && !SHOP_ENABLED) return NextResponse.json({ error: SHOP_SOON_MESSAGE }, { status: 403 });
  const plan = await planFor(editorId);
  if (purpose === "master") {
    if (!plan.active || !plan.features.client_delivery) {
      return NextResponse.json({ error: "Client delivery needs the Pro plan." }, { status: 402 });
    }
    // RLS: returns a row only if this editor owns the deliverable.
    const { data: d } = await supabase.from("deliverables").select("id,status").eq("id", deliverableId ?? "").maybeSingle();
    if (!d) return NextResponse.json({ error: "Deliverable not found." }, { status: 404 });
    if (d.status === "approved") return NextResponse.json({ error: "This cut is already approved." }, { status: 409 });
  }
  if (purpose === "work-video" && storage().kind !== "s3") {
    return NextResponse.json({ error: "Video uploads turn on once cloud storage is connected. Use a YouTube or Vimeo link for now." }, { status: 503 });
  }

  // Every upload counts against the plan's storage.
  try {
    await assertWithinQuota(editorId, plan.plan.storage_gb, size);
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 413 });
  }

  const ext = (filename.match(/\.([a-z0-9]{1,8})$/i)?.[1] ?? "bin").toLowerCase();
  const path =
    purpose === "master"
      ? `${editorId}/${deliverableId}/${randomUUID()}.${ext}`
      : purpose === "work-video"
        ? `${portfolioSourcePrefix(editorId)}${randomUUID()}.${ext}`
        : purpose === "payout-qr"
          ? `${payoutQrPrefix(editorId)}${randomUUID()}.${contentType.endsWith("png") ? "png" : contentType.endsWith("webp") ? "webp" : "jpg"}`
          : `${editorId}/${purpose}/${randomUUID()}.${ext}`;

  try {
    const target = await beginUpload({ bucket: rule.bucket, path, contentType, size, editorId });
    const publicUrl = rule.bucket === "public-assets" ? storage().publicUrl(path) : null;
    return NextResponse.json({ ...target, publicUrl });
  } catch (e) {
    console.error("[uploads.sign]", (e as Error).message);
    return NextResponse.json({ error: "Storage didn't accept the upload. Try again in a moment." }, { status: 502 });
  }
}

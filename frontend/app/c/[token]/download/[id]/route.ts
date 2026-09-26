import { NextResponse, type NextRequest } from "next/server";
import { portalDeliverable, resolvePortal } from "@backend/delivery/portal";
import { createAdminClient } from "@backend/db/admin";
import { DOWNLOAD_TTL, downloadName, signedUrl } from "@backend/delivery/storage";
import type { Deliverable } from "@backend/db/types";

/**
 * Full-quality download gate. Every click re-checks: live portal token →
 * deliverable belongs to this client → ledger says it's unlocked
 * (deliverable_download_allowed re-derives it from paid invoices / cycles)
 * → a fresh 60-second signed URL to the master. Nothing long-lived leaks.
 */
export async function GET(req: NextRequest, ctx: RouteContext<"/c/[token]/download/[id]">) {
  const { token, id } = await ctx.params;
  const s = await resolvePortal(token);
  if ("error" in s) return new NextResponse("This link has expired. Ask your editor for a new one.", { status: 401 });
  const d = (await portalDeliverable(s, id)) as Deliverable | null;
  if (!d) return new NextResponse("Not found", { status: 404 });

  const admin = createAdminClient();
  const { data: allowed, error } = await admin.rpc("deliverable_download_allowed", { p_deliverable: d.id });
  if (error || allowed !== true) return new NextResponse("This file is still locked.", { status: 403 });

  const versionId = d.approved_version_id ?? d.current_version_id;
  const { data: v } = await admin.from("deliverable_versions").select("master_path").eq("id", versionId!).single();
  const ext = v?.master_path.split(".").pop() ?? "mp4";
  const url = await signedUrl("masters", v?.master_path ?? null, DOWNLOAD_TTL, downloadName(d.title, ext));
  if (!url) return new NextResponse("File unavailable. Please contact your editor.", { status: 500 });

  await admin.from("download_events").insert({
    editor_id: s.editor.id,
    deliverable_id: d.id,
    ip: req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null,
    user_agent: req.headers.get("user-agent")?.slice(0, 300) ?? null,
  });
  return NextResponse.redirect(url, { status: 302, headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
}

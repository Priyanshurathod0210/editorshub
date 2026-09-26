import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@backend/db/admin";
import { hashToken } from "@backend/security/crypto";
import { DOWNLOAD_TTL, downloadName, signedUrl } from "@backend/delivery/storage";

/**
 * Shop download link from the buyer's email. Each hit consumes one of the
 * order's downloads atomically (consume_order_download) and redirects to a
 * 60-second signed URL. Expired / exhausted / unpaid links get a plain message.
 */
export async function GET(req: NextRequest, ctx: RouteContext<"/o/[token]">) {
  const { token } = await ctx.params;
  if (!/^[A-Za-z0-9_-]{20,100}$/.test(token)) return new NextResponse("Invalid link.", { status: 404 });
  const admin = createAdminClient();
  const { data, error } = await admin.rpc("consume_order_download", { p_token_hash: hashToken(token) });
  const row = Array.isArray(data) ? data[0] : null;
  if (error || !row) {
    return new NextResponse("This download link has expired or been used up. Reply to your receipt email and the seller can send a new one.", {
      status: 410,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }
  const ext = String(row.file_path).split(".").pop() ?? "zip";
  const url = await signedUrl("shop-files", row.file_path, DOWNLOAD_TTL, downloadName(row.title, ext));
  if (!url) return new NextResponse("File unavailable.", { status: 500 });
  await admin.from("download_events").insert({ editor_id: row.editor_id, order_id: row.order_id, ip: req.headers.get("x-forwarded-for")?.split(",")[0] ?? null });
  return NextResponse.redirect(url, { status: 302, headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
}

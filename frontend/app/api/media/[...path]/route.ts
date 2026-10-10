import { NextResponse, type NextRequest } from "next/server";
import { isPublicMediaPath, storage } from "@backend/storage";

/**
 * Public portfolio media (avatars, thumbnails, shop covers, portfolio video
 * web copies). The bucket itself is private; this route sends the viewer to
 * a short-lived signed link, and only for the public folders, so masters,
 * previews and shop files can never be fetched through it.
 *
 * Lives under /api/ so it answers on editor subdomains and custom domains
 * too (proxy.ts doesn't rewrite /api/), and the URL stored in the database
 * stays the same whichever store sits behind it.
 */

/** Link lifetime. Long enough to watch a reel; the redirect is cached for less. */
const LINK_TTL = 6 * 60 * 60;
const CACHE_SECONDS = 50 * 60;

async function handle(_req: NextRequest, { params }: RouteContext<"/api/media/[...path]">) {
  const { path: parts } = await params;
  const path = parts.join("/");
  if (!isPublicMediaPath(path)) return new NextResponse("Not found", { status: 404 });

  const store = storage();
  const url = store.kind === "s3" ? await store.signedGetUrl("public-assets", path, LINK_TTL) : store.publicUrl(path);
  if (!url) return new NextResponse("Not found", { status: 404 });

  return new NextResponse(null, {
    status: 302,
    headers: {
      Location: url,
      // Shared caches (Vercel's CDN) can answer repeat views without calling
      // this function; the link they hand out still has hours left.
      "Cache-Control": `public, max-age=${CACHE_SECONDS}, s-maxage=${CACHE_SECONDS}`,
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export const GET = handle;
export const HEAD = handle;

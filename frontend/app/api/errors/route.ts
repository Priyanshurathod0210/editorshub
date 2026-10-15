import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { recordError } from "@backend/observability/record";
import { clientIp, rateLimit } from "@backend/security/rate-limit";
import { createClient } from "@/server/supabase";

/**
 * Browser error reports from the error boundaries (lib/report-error.ts).
 *
 * Anyone can post here (a client on the portal, a visitor on an editor's
 * site), so: same origin only, a small body, a fixed shape, and limits per
 * IP. Signed-in editors get a roomier limit and their errors are tagged with
 * their editor id; reports without a session are also capped across the whole
 * instance. The server computes the group (fingerprint) and scrubs and
 * truncates everything before it is stored. Dropped reports still get 204, so
 * a page never retries.
 */
const MAX_BYTES = 16 * 1024;
const WINDOW = 10 * 60_000;

const body = z.object({
  message: z.string().max(2000),
  stack: z.string().max(12_000).optional(),
  digest: z.string().max(100).optional(),
  path: z.string().max(1000),
  boundary: z.enum(["root", "dashboard", "portal", "global"]).optional(),
});

function sameOrigin(req: NextRequest) {
  if (req.headers.get("sec-fetch-site") === "cross-site") return false;
  const origin = req.headers.get("origin");
  if (!origin) return true;
  try {
    return new URL(origin).host === req.headers.get("host");
  } catch {
    return false;
  }
}

/** The signed-in editor, if there is a session cookie at all. Never throws. */
async function editorId(req: NextRequest): Promise<{ signedIn: boolean; editorId: string | null }> {
  if (!req.cookies.getAll().some((c) => c.name.startsWith("sb-"))) return { signedIn: false, editorId: null };
  try {
    const supabase = await createClient();
    const { data } = await supabase.auth.getUser();
    if (!data.user) return { signedIn: false, editorId: null };
    const { data: editor } = await supabase.from("editors").select("id").eq("owner_id", data.user.id).maybeSingle();
    return { signedIn: true, editorId: editor?.id ?? null };
  } catch {
    return { signedIn: false, editorId: null };
  }
}

export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  const declared = Number(req.headers.get("content-length") ?? 0);
  if (declared > MAX_BYTES) return NextResponse.json({ error: "Too large." }, { status: 413 });
  const ip = clientIp(req.headers);
  // A first, cheap limit before any work (and before asking Supabase who this is).
  if (!rateLimit(`errors:ip:${ip}`, 30, WINDOW)) return NextResponse.json({ error: "Too many reports." }, { status: 429 });

  const text = await req.text().catch(() => "");
  if (text.length > MAX_BYTES) return NextResponse.json({ error: "Too large." }, { status: 413 });
  let json: unknown = null;
  try {
    json = JSON.parse(text);
  } catch {
    return NextResponse.json({ error: "Bad request." }, { status: 400 });
  }
  const parsed = body.safeParse(json);
  if (!parsed.success) return NextResponse.json({ error: "Bad request." }, { status: 400 });
  const d = parsed.data;

  const who = await editorId(req);
  if (!who.signedIn) {
    if (!rateLimit(`errors:anon:${ip}`, 5, WINDOW) || !rateLimit("errors:anon:all", 200, WINDOW)) {
      return new NextResponse(null, { status: 204 });
    }
  }

  await recordError({
    source: "client",
    message: d.boundary && d.boundary !== "root" ? `[${d.boundary}] ${d.message}` : d.message,
    stack: d.stack ?? null,
    digest: d.digest ?? null,
    path: d.path,
    editorId: who.editorId,
  });
  return new NextResponse(null, { status: 204 });
}

import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { uploadingEditor } from "@/server/upload-auth";
import { abortUpload, completeUpload, readTicket, signParts, uploadedParts } from "@backend/storage/uploads";

/**
 * The rest of a multipart upload started by /api/uploads/sign:
 *   parts    → presigned links for a batch of parts
 *   status   → which parts already arrived (to resume)
 *   complete → stitch the parts together (checked against the ticket's size)
 *   abort    → throw the parts away
 * Every call re-checks the session and that the ticket was issued to this editor.
 */
const body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("parts"), ticket: z.string().max(4000), parts: z.array(z.number().int().min(1).max(10_000)).min(1).max(100) }),
  z.object({ action: z.literal("status"), ticket: z.string().max(4000) }),
  z.object({ action: z.literal("complete"), ticket: z.string().max(4000) }),
  z.object({ action: z.literal("abort"), ticket: z.string().max(4000) }),
]);

export async function POST(req: NextRequest) {
  const { editorId, error: authError } = await uploadingEditor();
  if (authError) return NextResponse.json({ error: authError.message }, { status: authError.status });

  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Bad upload request." }, { status: 400 });
  const input = parsed.data;

  let ticket;
  try {
    ticket = readTicket(input.ticket, editorId);
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 403 });
  }

  try {
    switch (input.action) {
      case "parts":
        return NextResponse.json({ urls: await signParts(ticket, input.parts) });
      case "status":
        return NextResponse.json({ done: await uploadedParts(ticket) });
      case "complete":
        return NextResponse.json(await completeUpload(ticket));
      case "abort":
        await abortUpload(ticket);
        return NextResponse.json({ ok: true });
    }
  } catch (e) {
    const msg = (e as Error).message;
    console.error(`[uploads.${input.action}]`, msg);
    // NoSuchUpload: finished, aborted or cleaned up. The browser starts over.
    if (/NoSuchUpload|does not exist|not found/i.test(msg)) return NextResponse.json({ error: "This upload is no longer open. Start it again.", restart: true }, { status: 410 });
    if (input.action === "complete" && /isn't complete|unexpected parts/.test(msg)) return NextResponse.json({ error: msg }, { status: 409 });
    return NextResponse.json({ error: "Storage didn't respond. Try again in a moment." }, { status: 502 });
  }
}

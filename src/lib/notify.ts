import "server-only";
import { sendMail } from "@/lib/email";
import { formatINR } from "@/lib/money";
import { createAdminClient } from "@/lib/supabase/admin";
import { env } from "@/lib/env";

/** Event emails. Every one respects the dev allowlist in sendMail. */

async function editorEmail(editorId: string) {
  const admin = createAdminClient();
  const { data: e } = await admin.from("editors").select("owner_id, display_name, contact_email").eq("id", editorId).single();
  const { data: p } = await admin.from("profiles").select("email").eq("id", e!.owner_id).single();
  return { to: (p?.email ?? e!.contact_email) as string, name: e!.display_name as string, replyTo: (e!.contact_email ?? undefined) as string | undefined };
}

export async function notifyPortalLink(o: { to: string; clientName: string; editorName: string; url: string; replyTo?: string }) {
  return sendMail({
    to: o.to,
    replyTo: o.replyTo,
    subject: `${o.editorName} shared your project space`,
    heading: `Hi ${o.clientName}, your review space is ready`,
    lines: [
      `${o.editorName} will share cuts with you here. You can watch previews, leave notes on exact frames, approve work and pay invoices in one place.`,
      "Keep this link private. Anyone with it can see your projects.",
    ],
    cta: { label: "Open your projects", url: o.url },
  });
}

export async function notifyNewVersion(o: { to: string | null; clientName: string; editorName: string; title: string; version: number; portalUrl: string | null }) {
  if (!o.to || !o.portalUrl) return;
  return sendMail({
    to: o.to,
    subject: `New cut ready: ${o.title} (v${o.version})`,
    heading: `${o.title} v${o.version} is ready for review`,
    lines: [`${o.editorName} uploaded a new version. Watch it and leave notes on the frames you'd like changed, or approve it.`],
    cta: { label: "Review the cut", url: o.portalUrl },
  });
}

export async function notifyEditor(editorId: string, subject: string, lines: string[], path?: string) {
  const e = await editorEmail(editorId);
  return sendMail({ to: e.to, subject, heading: subject, lines, cta: path ? { label: "Open dashboard", url: `${env.appUrl()}${path}` } : undefined });
}

export async function notifyInvoice(o: { to: string | null; clientName: string; editorName: string; number: string; total: number; url: string | null; replyTo?: string }) {
  if (!o.to || !o.url) return;
  return sendMail({
    to: o.to,
    replyTo: o.replyTo,
    subject: `Invoice ${o.number} from ${o.editorName} (${formatINR(o.total)})`,
    heading: `Invoice ${o.number}: ${formatINR(o.total)}`,
    lines: [`Hi ${o.clientName}, ${o.editorName} has sent you an invoice. Full-quality files unlock as soon as it's paid.`],
    cta: { label: "View and pay", url: o.url },
  });
}

export async function notifyUnlocked(o: { to: string | null; clientName: string; titles: string[]; url: string | null }) {
  if (!o.to || !o.url || o.titles.length === 0) return;
  return sendMail({
    to: o.to,
    subject: o.titles.length === 1 ? `Unlocked: ${o.titles[0]}` : `${o.titles.length} files unlocked`,
    heading: "Your full-quality files are ready",
    lines: [`Thanks ${o.clientName}. These are now available to download without watermark:`, ...o.titles.map((t) => `• ${t}`)],
    cta: { label: "Download", url: o.url },
  });
}

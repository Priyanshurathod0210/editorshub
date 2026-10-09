import "server-only";
import { Resend } from "resend";
import { env } from "../config/env";

type Mail = { to: string; subject: string; heading: string; lines: string[]; cta?: { label: string; url: string }; replyTo?: string };

/**
 * Every email goes through here. Outside production, mail is only sent to
 * addresses on EMAIL_DEV_ALLOWLIST; everything else is logged, so testing
 * never emails a real client.
 */
export async function sendMail(m: Mail): Promise<{ sent: boolean; reason?: string }> {
  const to = m.to.trim().toLowerCase();
  if (!env.isProd() && !env.emailAllowlist().includes(to)) {
    console.info(`[email:dev-suppressed] to=${to} subject="${m.subject}" cta=${m.cta?.url ?? "-"}`);
    return { sent: false, reason: "dev-allowlist" };
  }
  if (!env.resendKey()) {
    console.warn(`[email:no-key] to=${to} subject="${m.subject}"`);
    return { sent: false, reason: "no-key" };
  }
  const resend = new Resend(env.resendKey());
  const { error } = await resend.emails.send({
    from: env.emailFrom(),
    to,
    subject: m.subject,
    replyTo: m.replyTo,
    html: render(m),
    text: [m.heading, "", ...m.lines, m.cta ? `\n${m.cta.label}: ${m.cta.url}` : ""].join("\n"),
  });
  if (error) {
    console.error("[email:error]", error);
    return { sent: false, reason: error.message };
  }
  return { sent: true };
}

function esc(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

// Plain, DESIGN.md-aligned transactional layout: white canvas, ink text, one black CTA.
function render(m: Mail) {
  return `<!doctype html><html><body style="margin:0;background:#fafafa;font-family:Inter,-apple-system,system-ui,sans-serif;color:#171717">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:40px 16px">
<table role="presentation" width="100%" style="max-width:520px;background:#fff;border:1px solid #dcdee0;border-radius:12px" cellpadding="0" cellspacing="0">
<tr><td style="padding:32px">
<p style="margin:0 0 24px"><img src="${esc(env.appUrl())}/email/dailie-logo.png" width="102" height="32" alt="Dailie" style="display:block;border:0;height:32px;width:102px;font-size:15px;font-weight:600;color:#171717"></p>
<h1 style="margin:0 0 16px;font-size:22px;line-height:1.25;letter-spacing:-.5px;font-weight:600">${esc(m.heading)}</h1>
${m.lines.map((l) => `<p style="margin:0 0 12px;font-size:15px;line-height:1.5;color:#60646c">${esc(l)}</p>`).join("")}
${m.cta ? `<p style="margin:24px 0 0"><a href="${esc(m.cta.url)}" style="display:inline-block;background:#000;color:#fff;text-decoration:none;font-size:14px;font-weight:500;padding:12px 18px;border-radius:8px">${esc(m.cta.label)}</a></p>` : ""}
</td></tr></table>
<p style="font-size:12px;color:#999;margin:16px 0 0">Sent via Dailie on behalf of your editor.</p>
</td></tr></table></body></html>`;
}

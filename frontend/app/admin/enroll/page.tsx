import { redirect } from "next/navigation";
import { adminState, sealSetup } from "@/server/admin";
import { UpiQr } from "@/components/upi-qr";
import { QR_MAX_BYTES } from "@backend/domain/qr";
import { groupSecret, newTotpSecret, otpauthUri } from "@backend/security/totp";
import { GateShell } from "../gate";
import { EnrollFlow } from "./enroll-flow";
import "../admin.css";

export const metadata = { title: "Set up the admin console", robots: { index: false } };

/**
 * First visit to the console (D-37): connect an authenticator app. A fresh
 * secret is drawn on every render and saved only once a code from the app
 * matches (enroll in actions.ts). After that the same flow shows the
 * recovery codes once; the page itself then reads as "set up".
 */
export default async function EnrollPage() {
  const { user, state } = await adminState("/admin/enroll");
  if (state.kind === "locked") redirect("/admin/unlock");
  if (state.kind === "none") redirect("/dashboard");

  if (state.kind === "missing") {
    return (
      <GateShell email={user.email}>
        <div className="pa-gate-box">
          <p className="pa-gate-k">
            <i aria-hidden="true" /> Admin console
          </p>
          <h1 className="pa-gate-h">One step first</h1>
          <p className="pa-gate-sub">
            The admin team isn&apos;t in the database yet. Run migration <b>0010_admin_team.sql</b> on Supabase, then reload this page to connect your authenticator.
          </p>
        </div>
      </GateShell>
    );
  }

  const email = (state.member?.email ?? user.email ?? "").toLowerCase();
  let setup: { qr: string | null; secret: string; ticket: string } | null = null;
  if (state.kind === "enroll") {
    const secret = newTotpSecret();
    const uri = otpauthUri(email, secret);
    setup = { qr: Buffer.byteLength(uri) <= QR_MAX_BYTES ? uri : null, secret: groupSecret(secret), ticket: sealSetup(user.id, secret) };
  }

  return (
    <GateShell email={user.email}>
      <EnrollFlow
        key="enroll"
        email={email}
        firstOwner={state.kind === "enroll" && !state.member}
        setup={
          setup && {
            secret: setup.secret,
            ticket: setup.ticket,
            qr: setup.qr ? <UpiQr value={setup.qr} label={`QR code for Dailie Admin, ${email}`} className="pa-qr" /> : null,
          }
        }
      />
    </GateShell>
  );
}

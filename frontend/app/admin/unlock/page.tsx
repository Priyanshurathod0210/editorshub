import { redirect } from "next/navigation";
import { adminState, lockedNow, safeAdminPath } from "@/server/admin";
import { ActionForm, Submit } from "@/components/action-form";
import { CodeField } from "../code-field";
import { GateShell } from "../gate";
import { unlock, unlockWithRecovery } from "./actions";
import "../admin.css";

export const metadata = { title: "Unlock the admin console", robots: { index: false } };

/** The code screen: every opening of the console starts here (D-37). */
export default async function UnlockPage({ searchParams }: PageProps<"/admin/unlock">) {
  const sp = await searchParams;
  const next = safeAdminPath(sp.next);
  const { user, state } = await adminState("/admin/unlock");
  if (state.kind === "open") redirect(next);
  if (state.kind === "enroll" || state.kind === "missing") redirect("/admin/enroll");
  if (state.kind !== "locked") redirect("/dashboard");
  const lockedUntil = lockedNow(state.member.locked_until) ? state.member.locked_until : null;

  return (
    <GateShell email={user.email}>
      <div className="pa-gate-box">
        <p className="pa-gate-k">
          <i aria-hidden="true" /> {sp.locked ? "Locked" : "Admin console"}
        </p>
        <h1 className="pa-gate-h">Enter your code</h1>
        <p className="pa-gate-sub">
          Open your authenticator app and type the 6-digit code shown for <b>Dailie Admin</b>. It&apos;s asked each time you open the console, and again after 15 minutes away.
        </p>
        {lockedUntil && (
          <p className="note note-warn pa-gate-note" role="status">
            Too many wrong codes. Try again after{" "}
            {new Date(lockedUntil).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" })}.
          </p>
        )}
        <ActionForm action={unlock} className="pa-gate-form">
          <input type="hidden" name="next" value={next} />
          <CodeField />
          <Submit pendingLabel="Checking…">Unlock</Submit>
        </ActionForm>
        <details className="pa-gate-alt">
          <summary>Lost your phone? Use a recovery code</summary>
          <ActionForm action={unlockWithRecovery} className="pa-gate-form">
            <input type="hidden" name="next" value={next} />
            <label>
              <span className="sr-only">Recovery code</span>
              <input name="recovery" required autoComplete="off" spellCheck={false} placeholder="abcde-23456" aria-label="Recovery code" className="input pa-gate-rc" />
            </label>
            <Submit variant="secondary" pendingLabel="Checking…">
              Unlock with recovery code
            </Submit>
          </ActionForm>
          <p className="pa-gate-fine">Each recovery code works once. If you&apos;ve lost them too, ask the owner to reset your authenticator.</p>
        </details>
      </div>
    </GateShell>
  );
}

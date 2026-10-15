"use client";

import Link from "next/link";
import { useActionState, type ReactNode } from "react";
import { CopyButton } from "@/components/copy-button";
import { CodeField } from "../code-field";
import { enroll, type EnrollResult } from "./actions";

/**
 * Connect an authenticator, then keep the recovery codes. The codes live
 * only in this component's state: when the action sets the unlock cookie
 * the page re-renders, but this component stays mounted and keeps them.
 */
export function EnrollFlow({ email, firstOwner, setup }: { email: string; firstOwner: boolean; setup: { qr: ReactNode; secret: string; ticket: string } | null }) {
  const [state, action, pending] = useActionState<EnrollResult, FormData>(enroll, null);

  if (state?.codes) {
    return (
      <div className="pa-gate-box pa-gate-wide">
        <p className="pa-gate-k is-on">
          <i aria-hidden="true" /> Authenticator connected
        </p>
        <h1 className="pa-gate-h">Keep these recovery codes</h1>
        <p className="pa-gate-sub">
          If you lose your phone, each code opens the console once. They&apos;re shown only now: Dailie keeps a fingerprint of each, never the codes. Save them in your password manager or print them.
        </p>
        <ol className="pa-rc" aria-label="Recovery codes">
          {state.codes.map((c) => (
            <li key={c} className="tabular">
              {c}
            </li>
          ))}
        </ol>
        <div className="pa-gate-acts">
          <CopyButton value={state.codes.join("\n")} label="Copy all codes" />
          <Link href="/admin" className="btn btn-primary">
            I&apos;ve saved them, open the console
          </Link>
        </div>
      </div>
    );
  }

  if (!setup) {
    return (
      <div className="pa-gate-box">
        <p className="pa-gate-k is-on">
          <i aria-hidden="true" /> Admin console
        </p>
        <h1 className="pa-gate-h">You&apos;re set up</h1>
        <p className="pa-gate-sub">Your authenticator is connected to this account. The console asks for its code each time you open it.</p>
        <div className="pa-gate-acts">
          <Link href="/admin" className="btn btn-primary">
            Open the console
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="pa-gate-box pa-gate-wide">
      <p className="pa-gate-k">
        <i aria-hidden="true" /> {firstOwner ? "Owner set-up" : "Admin team set-up"}
      </p>
      <h1 className="pa-gate-h">Connect your authenticator</h1>
      <p className="pa-gate-sub">
        {firstOwner
          ? "You're setting up the admin console as its owner. From now on it opens only with a code from your phone, and you add the rest of the team from inside."
          : "The owner added you to the admin team. Connect an authenticator app once; after that the console asks for its code each time you open it."}
      </p>

      <div className="pa-enroll">
        <figure className="pa-enroll-qr">
          {setup.qr ?? <p className="pa-gate-fine">This email is too long for a QR code. Use the key below.</p>}
          <figcaption>Dailie Admin · {email}</figcaption>
        </figure>
        <ol className="pa-steps">
          <li>
            <span className="tabular">01</span>
            <div>
              <b>Scan the code</b>
              <p>In Microsoft Authenticator, tap + then &quot;Other account&quot; (Google Authenticator: + then &quot;Scan a QR code&quot;) and point your camera at it.</p>
            </div>
          </li>
          <li>
            <span className="tabular">02</span>
            <div>
              <b>Or type the key</b>
              <p>Choose to enter a code manually, name it Dailie Admin, and type:</p>
              <p className="pa-secret">
                <code>{setup.secret}</code>
                <CopyButton value={setup.secret.replace(/\s/g, "")} label="Copy key" />
              </p>
            </div>
          </li>
          <li>
            <span className="tabular">03</span>
            <div>
              <b>Confirm with a code</b>
              <p>Type the 6-digit code the app now shows for Dailie Admin.</p>
              <form action={action} className="pa-gate-form">
                <input type="hidden" name="ticket" value={setup.ticket} />
                <CodeField />
                <button type="submit" disabled={pending} className="btn btn-primary">
                  {pending ? "Checking…" : "Confirm and turn on"}
                </button>
                {state?.error && (
                  <p role="alert" className="note note-error action-note">
                    {state.error}
                  </p>
                )}
              </form>
            </div>
          </li>
        </ol>
      </div>
      <p className="pa-gate-fine">Reloading this page makes a new key. If you do, remove the old Dailie Admin entry from the app and scan again.</p>
    </div>
  );
}

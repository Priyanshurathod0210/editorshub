import Link from "next/link";
import { redirect } from "next/navigation";
import { ActionForm, Submit } from "@/components/action-form";
import { Field } from "@/components/ui";
import { env } from "@backend/config/env";
import { redeemCode } from "../actions";

export const metadata = { title: "Early access", robots: { index: false } };

/**
 * Where an email without access lands after trying to sign up or sign in.
 * The sign-in and sign-up actions have already recorded it as a request;
 * this page only shows it, and takes an early access code.
 */
export default async function EarlyAccessPage({ searchParams }: PageProps<"/early-access">) {
  if (!env.earlyAccess()) redirect("/signup");
  const sp = await searchParams;
  const raw = typeof sp.email === "string" ? sp.email.trim().toLowerCase() : "";
  const email = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw) && raw.length <= 254 ? raw : "";

  return (
    <>
      <p className="au-ea-k">
        <i aria-hidden="true" /> Early access
      </p>
      <h1 className="au-title">Thanks for your interest.</h1>
      {email ? (
        <p className="au-sub">
          Dailie is opening to editors in small waves. We&apos;ve saved <b>{email}</b> and will email you when your spot opens.
        </p>
      ) : (
        <p className="au-sub">Dailie is opening to editors in small waves. New accounts need an invite or an early access code.</p>
      )}

      <ol className="au-ea-steps" aria-label="Where you are">
        <li className={email ? "is-done" : ""}>
          <span>01</span> On the list
        </li>
        <li>
          <span>02</span> Invite by email
        </li>
        <li>
          <span>03</span> Create your site
        </li>
      </ol>

      <section className="au-ea-code" aria-labelledby="ea-code-h">
        <h2 id="ea-code-h">Have an early access code?</h2>
        <p>Enter it to create your account{email ? " with this email" : ""} now.</p>
        <ActionForm action={redeemCode} className="au-fields">
          {email ? (
            <input type="hidden" name="email" value={email} />
          ) : (
            <Field label="Email" name="ea-email">
              <input id="ea-email" name="email" type="email" autoComplete="email" required className="input" />
            </Field>
          )}
          <Field label="Code" name="ea-code">
            <input
              id="ea-code"
              name="code"
              required
              maxLength={40}
              autoComplete="one-time-code"
              autoCapitalize="characters"
              spellCheck={false}
              placeholder="XXXXX-XXXXX"
              className="input au-ea-input"
            />
          </Field>
          <Submit pendingLabel="Checking…">Continue with code</Submit>
        </ActionForm>
      </section>

      <p className="au-back">
        {email ? "Not you? " : ""}
        <Link href="/login" className="link">
          Use another email
        </Link>{" "}
        · <Link href="/" className="link">
          Back to Dailie
        </Link>
      </p>
    </>
  );
}

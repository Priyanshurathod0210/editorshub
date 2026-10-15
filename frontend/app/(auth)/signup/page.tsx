import Link from "next/link";
import { ActionForm, Submit } from "@/components/action-form";
import { Field } from "@/components/ui";
import { Icon } from "@/components/icons/icon";
import { env } from "@backend/config/env";
import { signUp } from "../actions";

export const metadata = { title: "Create your site" };

export default async function SignupPage({ searchParams }: PageProps<"/signup">) {
  const sp = await searchParams;
  const email = typeof sp.email === "string" ? sp.email.slice(0, 254) : "";
  const approved = sp.approved === "1" && email !== "";
  const gated = env.earlyAccess();
  return (
    <>
      <h1 className="au-title">Create your site</h1>
      <p className="au-sub">
        Already have an account?{" "}
        <Link href="/login" className="link">
          Sign in
        </Link>
      </p>
      {approved ? (
        <p role="status" className="note note-success au-note">
          <span>
            You&apos;re in. Create your account with <b>{email}</b>.
          </span>
        </p>
      ) : gated ? (
        <p className="note note-info au-note">
          <span>
            Dailie is in early access: approved emails and code holders can create an account.{" "}
            <Link href="/early-access" className="link">
              Have a code?
            </Link>
          </span>
        </p>
      ) : null}
      <p className="au-perks">
        <span>
          <Icon name="check" size={14} weight={2.4} /> 14 days of every feature
        </span>
        <span>
          <Icon name="check" size={14} weight={2.4} /> No card needed
        </span>
      </p>
      <ActionForm action={signUp} className="au-fields">
        <Field label="Your name" name="full_name">
          <input id="full_name" name="full_name" autoComplete="name" required className="input" />
        </Field>
        <Field label="Email" name="email">
          <input id="email" name="email" type="email" autoComplete="email" defaultValue={email} required className="input" />
        </Field>
        <Field label="Password" name="password" hint="At least 8 characters.">
          <input id="password" name="password" type="password" autoComplete="new-password" minLength={8} required className="input" />
        </Field>
        <Submit pendingLabel="Creating…">Create account</Submit>
      </ActionForm>
      <p className="au-legal">
        By continuing you agree to the <Link href="/legal/terms">Terms</Link> and <Link href="/legal/privacy">Privacy Policy</Link>.
      </p>
    </>
  );
}

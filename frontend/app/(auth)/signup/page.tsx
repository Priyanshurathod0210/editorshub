import Link from "next/link";
import { ActionForm, Submit } from "@/components/action-form";
import { Field } from "@/components/ui";
import { Icon } from "@/components/icons/icon";
import { signUp } from "../actions";

export const metadata = { title: "Create your site" };

export default function SignupPage() {
  return (
    <>
      <h1 className="au-title">Create your site</h1>
      <p className="au-sub">
        Already have an account?{" "}
        <Link href="/login" className="link">
          Sign in
        </Link>
      </p>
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
          <input id="email" name="email" type="email" autoComplete="email" required className="input" />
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

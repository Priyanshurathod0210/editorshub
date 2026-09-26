import Link from "next/link";
import { ActionForm, Submit } from "@/components/action-form";
import { Field } from "@/components/ui";
import { signUp } from "../actions";

export const metadata = { title: "Create your site" };

export default function SignupPage() {
  return (
    <>
      <h1 className="display-sm mb-2">Create your site</h1>
      <p className="mb-6 text-[14px] text-body">
        14 days of every feature, no card needed. Already have an account?{" "}
        <Link href="/login" className="link">
          Sign in
        </Link>
      </p>
      <div className="card p-6">
        <ActionForm action={signUp} className="space-y-4">
          <Field label="Your name" name="full_name">
            <input id="full_name" name="full_name" autoComplete="name" required className="input" />
          </Field>
          <Field label="Email" name="email">
            <input id="email" name="email" type="email" autoComplete="email" required className="input" />
          </Field>
          <Field label="Password" name="password" hint="At least 8 characters.">
            <input id="password" name="password" type="password" autoComplete="new-password" minLength={8} required className="input" />
          </Field>
          <Submit className="w-full">Create account</Submit>
          <p className="text-[12px] text-muted">
            By continuing you agree to the{" "}
            <Link href="/legal/terms" className="underline">
              Terms
            </Link>{" "}
            and{" "}
            <Link href="/legal/privacy" className="underline">
              Privacy Policy
            </Link>
            .
          </p>
        </ActionForm>
      </div>
    </>
  );
}

import Link from "next/link";
import { ActionForm, Submit } from "@/components/action-form";
import { Field } from "@/components/ui";
import { env } from "@backend/config/env";
import { sendLoginCode, signIn } from "../actions";

export const metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const sp = await searchParams;
  const next = typeof sp.next === "string" ? sp.next : "/dashboard";
  return (
    <>
      <h1 className="au-title">Sign in</h1>
      <p className="au-sub">
        New here?{" "}
        {env.earlyAccess() ? (
          <Link href="/#early-access" className="link">
            Request early access
          </Link>
        ) : (
          <Link href="/signup" className="link">
            Create your site
          </Link>
        )}
      </p>
      <ActionForm action={signIn} className="au-fields">
        <input type="hidden" name="next" value={next} />
        <Field label="Email" name="email">
          <input id="email" name="email" type="email" autoComplete="email" required className="input" />
        </Field>
        <Field label="Password" name="password">
          <input id="password" name="password" type="password" autoComplete="current-password" required className="input" />
        </Field>
        <Submit pendingLabel="Signing in…">Sign in</Submit>
      </ActionForm>
      <p className="au-or">or</p>
      <details className="au-alt">
        <summary>Email me a sign-in code</summary>
        <ActionForm action={sendLoginCode}>
          <input type="hidden" name="next" value={next} />
          <Field label="Email for the code" name="code-email">
            <input id="code-email" name="email" type="email" autoComplete="email" placeholder="you@studio.com" required className="input" />
          </Field>
          <Submit variant="secondary" pendingLabel="Sending…">
            Send a 6-digit code
          </Submit>
        </ActionForm>
      </details>
    </>
  );
}

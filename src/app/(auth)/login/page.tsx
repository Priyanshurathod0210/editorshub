import Link from "next/link";
import { ActionForm, Submit } from "@/components/action-form";
import { Field } from "@/components/ui";
import { magicLink, signIn } from "../actions";

export const metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const sp = await searchParams;
  const next = typeof sp.next === "string" ? sp.next : "/dashboard";
  return (
    <>
      <h1 className="display-sm mb-2">Sign in</h1>
      <p className="mb-6 text-[14px] text-body">
        New here?{" "}
        <Link href="/signup" className="link">
          Create your site
        </Link>
      </p>
      <div className="card p-6">
        <ActionForm action={signIn} className="space-y-4">
          <input type="hidden" name="next" value={next} />
          <Field label="Email" name="email">
            <input id="email" name="email" type="email" autoComplete="email" required className="input" />
          </Field>
          <Field label="Password" name="password">
            <input id="password" name="password" type="password" autoComplete="current-password" required className="input" />
          </Field>
          <Submit className="w-full">Sign in</Submit>
        </ActionForm>
        <div className="my-5 h-px bg-hairline" />
        <ActionForm action={magicLink} className="space-y-3">
          <input type="hidden" name="next" value={next} />
          <p className="text-[13px] text-body">Or get a one-time sign-in link</p>
          <div className="flex gap-2">
            <input name="email" type="email" placeholder="you@studio.com" required className="input" />
            <Submit variant="secondary">Send</Submit>
          </div>
        </ActionForm>
      </div>
    </>
  );
}

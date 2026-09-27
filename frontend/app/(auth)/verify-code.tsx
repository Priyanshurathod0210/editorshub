import Link from "next/link";
import { ActionForm, Submit } from "@/components/action-form";
import { OtpInput } from "@/components/otp-input";
import { resendCode, verifyCode } from "./actions";

/** Shared "enter the 6-digit code" screen for sign-in and sign-up. */
export function VerifyCode({ email, next, purpose }: { email: string; next?: string; purpose: "login" | "signup" }) {
  return (
    <>
      <h1 className="display-sm mb-2">{purpose === "signup" ? "Confirm your email" : "Check your email"}</h1>
      <p className="mb-6 text-[14px] text-body">
        We sent a 6-digit code to <span className="font-medium text-ink">{email}</span>. It expires in 10 minutes.
      </p>
      <div className="card p-6">
        <ActionForm action={verifyCode} className="space-y-5">
          <input type="hidden" name="email" value={email} />
          <input type="hidden" name="purpose" value={purpose} />
          {next && <input type="hidden" name="next" value={next} />}
          <OtpInput />
          <Submit className="w-full" pendingLabel="Checking…">
            {purpose === "signup" ? "Confirm and continue" : "Sign in"}
          </Submit>
        </ActionForm>
        <div className="my-5 h-px bg-hairline" />
        <ActionForm action={resendCode} className="flex items-center justify-between gap-3">
          <input type="hidden" name="email" value={email} />
          <input type="hidden" name="purpose" value={purpose} />
          <span className="text-[13px] text-body">Didn&apos;t get it? Check spam, or</span>
          <Submit variant="secondary" className="btn-sm" pendingLabel="Sending…">
            Send a new code
          </Submit>
        </ActionForm>
      </div>
      <p className="mt-6 text-[13px] text-body">
        Wrong address?{" "}
        <Link href={purpose === "signup" ? "/signup" : "/login"} className="link">
          Start again
        </Link>
      </p>
    </>
  );
}

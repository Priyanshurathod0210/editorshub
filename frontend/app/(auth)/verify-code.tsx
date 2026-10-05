import Link from "next/link";
import { ActionForm, Submit } from "@/components/action-form";
import { OtpInput } from "@/components/otp-input";
import { resendCode, verifyCode } from "./actions";

/** Shared "enter the 6-digit code" screen for sign-in and sign-up. */
export function VerifyCode({ email, next, purpose }: { email: string; next?: string; purpose: "login" | "signup" }) {
  return (
    <>
      <h1 className="au-title">{purpose === "signup" ? "Confirm your email" : "Check your email"}</h1>
      <p className="au-sub">
        We sent a 6-digit code to <b>{email}</b>. It expires in 10 minutes.
      </p>
      <ActionForm action={verifyCode} className="au-fields">
        <input type="hidden" name="email" value={email} />
        <input type="hidden" name="purpose" value={purpose} />
        {next && <input type="hidden" name="next" value={next} />}
        <OtpInput />
        <Submit pendingLabel="Checking…">{purpose === "signup" ? "Confirm and continue" : "Sign in"}</Submit>
      </ActionForm>
      <ActionForm action={resendCode} className="au-resend">
        <input type="hidden" name="email" value={email} />
        <input type="hidden" name="purpose" value={purpose} />
        <span>Didn&apos;t get it? Check spam, or</span>
        <Submit variant="secondary" className="btn-sm" pendingLabel="Sending…">
          Send a new code
        </Submit>
      </ActionForm>
      <p className="au-back">
        Wrong address?{" "}
        <Link href={purpose === "signup" ? "/signup" : "/login"} className="link">
          Start again
        </Link>
      </p>
    </>
  );
}

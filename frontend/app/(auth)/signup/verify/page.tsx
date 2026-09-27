import { redirect } from "next/navigation";
import { VerifyCode } from "../../verify-code";

export const metadata = { title: "Confirm your email" };

export default async function SignupVerify({ searchParams }: PageProps<"/signup/verify">) {
  const sp = await searchParams;
  const email = typeof sp.email === "string" ? sp.email : "";
  if (!email) redirect("/signup");
  return <VerifyCode email={email} purpose="signup" />;
}

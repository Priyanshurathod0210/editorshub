import { redirect } from "next/navigation";
import { VerifyCode } from "../../verify-code";

export const metadata = { title: "Enter your code" };

export default async function LoginVerify({ searchParams }: PageProps<"/login/verify">) {
  const sp = await searchParams;
  const email = typeof sp.email === "string" ? sp.email : "";
  if (!email) redirect("/login");
  return <VerifyCode email={email} next={typeof sp.next === "string" ? sp.next : "/dashboard"} purpose="login" />;
}

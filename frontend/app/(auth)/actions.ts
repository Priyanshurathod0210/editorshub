"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { z } from "zod";
import { createClient } from "@/server/supabase";
import { clientIp, rateLimit } from "@backend/security/rate-limit";
import type { ActionResult } from "@/components/action-form";

const creds = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email."),
  password: z.string().min(8, "Use at least 8 characters."),
});

function safeNext(next: FormDataEntryValue | null) {
  const n = String(next ?? "");
  return n.startsWith("/") && !n.startsWith("//") ? n : "/dashboard";
}

const emailSchema = z.string().trim().toLowerCase().email();

/** Per-IP and per-address limits on sending codes (Resend + Supabase quotas, abuse). */
async function allowSend(email: string) {
  const ip = clientIp(await headers());
  return rateLimit(`otp:ip:${ip}`, 5, 10 * 60_000) && rateLimit(`otp:email:${email}`, 3, 10 * 60_000);
}

// Supabase says this when shouldCreateUser is false and the address is unknown.
// We answer the same either way so the form can't be used to discover accounts.
const unknownUser = (msg: string) => /signups not allowed|user not found/i.test(msg);

export async function signIn(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const parsed = creds.safeParse({ email: fd.get("email"), password: fd.get("password") });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) {
    if (/email not confirmed/i.test(error.message)) redirect(`/signup/verify?email=${encodeURIComponent(parsed.data.email)}`);
    return { error: error.message === "Invalid login credentials" ? "Email or password is wrong." : error.message };
  }
  redirect(safeNext(fd.get("next")));
}

export async function signUp(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const parsed = creds.extend({ full_name: z.string().trim().min(1, "Tell us your name.").max(80) }).safeParse({
    email: fd.get("email"),
    password: fd.get("password"),
    full_name: fd.get("full_name"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: { data: { full_name: parsed.data.full_name } },
  });
  if (error) return { error: error.message };
  // Email confirmation on: Supabase has emailed a 6-digit code.
  if (!data.session) redirect(`/signup/verify?email=${encodeURIComponent(parsed.data.email)}`);
  redirect("/onboarding");
}

/**
 * Sign in with a 6-digit email code (Supabase Auth, delivered by Resend SMTP).
 * Replaces magic links: a code works on any device, not only the one that
 * opened the email.
 */
export async function sendLoginCode(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const email = emailSchema.safeParse(fd.get("email"));
  if (!email.success) return { error: "Enter a valid email." };
  if (!(await allowSend(email.data))) return { error: "Too many codes requested. Wait a few minutes and try again." };
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({ email: email.data, options: { shouldCreateUser: false } });
  if (error && !unknownUser(error.message)) return { error: error.message };
  redirect(`/login/verify?email=${encodeURIComponent(email.data)}&next=${encodeURIComponent(safeNext(fd.get("next")))}`);
}

const codeSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email."),
  token: z.string().regex(/^\d{6}$/, "Enter the 6-digit code from the email."),
  purpose: z.enum(["login", "signup"]),
});

export async function verifyCode(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const parsed = codeSchema.safeParse({
    email: fd.get("email"),
    token: String(fd.get("token") ?? "").replace(/\D/g, ""),
    purpose: fd.get("purpose"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { email, token, purpose } = parsed.data;
  if (!rateLimit(`verify:ip:${clientIp(await headers())}`, 20, 10 * 60_000) || !rateLimit(`verify:email:${email}`, 8, 10 * 60_000)) {
    return { error: "Too many attempts. Request a new code in a few minutes." };
  }
  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ email, token, type: purpose === "signup" ? "signup" : "email" });
  if (error) return { error: /expired|invalid/i.test(error.message) ? "That code is wrong or has expired. Request a new one." : error.message };
  redirect(purpose === "signup" ? "/onboarding" : safeNext(fd.get("next")));
}

export async function resendCode(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const email = emailSchema.safeParse(fd.get("email"));
  if (!email.success) return { error: "Enter a valid email." };
  if (!(await allowSend(email.data))) return { error: "Too many codes requested. Wait a few minutes and try again." };
  const supabase = await createClient();
  const { error } =
    fd.get("purpose") === "signup"
      ? await supabase.auth.resend({ type: "signup", email: email.data })
      : await supabase.auth.signInWithOtp({ email: email.data, options: { shouldCreateUser: false } });
  if (error && !unknownUser(error.message)) return { error: error.message };
  return { ok: "A new code is on its way." };
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}

"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { z } from "zod";
import { createClient } from "@/server/supabase";
import { clientIp, rateLimit } from "@backend/security/rate-limit";
import { env } from "@backend/config/env";
import { allowedToSignUp, earlyAccessStatus, recordEarlyAccessRequest, redeemEarlyAccessCode } from "@backend/account/early-access";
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

/**
 * Early access (migration 0009): someone without access is recorded as a
 * request and shown the early access screen instead of a form error. The
 * recording is rate-limited per IP so these forms can't fill the list.
 */
async function sendToEarlyAccess(email: string, source: "sign-up attempt" | "sign-in attempt", name?: string): Promise<never> {
  if (rateLimit(`ea:ip:${clientIp(await headers())}`, 10, 10 * 60_000)) {
    await recordEarlyAccessRequest(email, source, name).catch(() => {});
  }
  redirect(`/early-access?email=${encodeURIComponent(email)}`);
}

/** An approved email with no account yet: straight to sign-up, email filled in. */
const toSignUp = (email: string): never => redirect(`/signup?email=${encodeURIComponent(email)}&approved=1`);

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
    if (error.message === "Invalid login credentials" && env.earlyAccess()) {
      // No account for this email: during early access, say so properly.
      const status = await earlyAccessStatus(parsed.data.email);
      if (status === "approved") toSignUp(parsed.data.email);
      if (status !== "account") await sendToEarlyAccess(parsed.data.email, "sign-in attempt");
    }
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
  // The early access gate, checked before Supabase creates anything or sends a
  // code. The database refuses an unapproved email on its own as well.
  if (!(await allowedToSignUp(parsed.data.email))) await sendToEarlyAccess(parsed.data.email, "sign-up attempt", parsed.data.full_name);
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: { data: { full_name: parsed.data.full_name } },
  });
  if (error) {
    // The database's own gate (e.g. the approval was withdrawn a moment ago).
    if (/database error saving new user|early access/i.test(error.message)) await sendToEarlyAccess(parsed.data.email, "sign-up attempt", parsed.data.full_name);
    return { error: error.message };
  }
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
  if (env.earlyAccess()) {
    // Checked before any email goes out: only existing accounts get a code.
    const status = await earlyAccessStatus(email.data);
    if (status === "approved") toSignUp(email.data);
    if (status !== "account") await sendToEarlyAccess(email.data, "sign-in attempt");
  }
  const supabase = await createClient();
  // Never creates a user: new accounts come only from sign-up, behind the gate.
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

/** "Have an early access code?" on the early access screen. */
export async function redeemCode(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const parsed = z
    .object({ email: emailSchema, code: z.string().trim().min(1).max(40) })
    .safeParse({ email: fd.get("email"), code: fd.get("code") });
  if (!parsed.success) return { error: parsed.error.issues[0].path[0] === "email" ? "Enter a valid email." : "Enter your code." };
  const { email, code } = parsed.data;
  if (!rateLimit(`ea-code:ip:${clientIp(await headers())}`, 10, 10 * 60_000) || !rateLimit(`ea-code:email:${email}`, 5, 10 * 60_000)) {
    return { error: "Too many tries. Wait a few minutes and try again." };
  }
  if (!(await redeemEarlyAccessCode(code, email))) return { error: "That code isn't valid. Check it and try again." };
  // Already has an account (no use of the code was spent): just sign in.
  if ((await earlyAccessStatus(email)) === "account") redirect("/login");
  toSignUp(email);
  return null;
}

export type EarlyAccessResult = { error?: string; ok?: "listed" | "approved" | "account" } | null;

/** The landing page's early access form. Same answer for a new or a repeat email. */
export async function requestEarlyAccess(_: EarlyAccessResult, fd: FormData): Promise<EarlyAccessResult> {
  const parsed = z
    .object({
      email: z.string().trim().toLowerCase().email("Enter a valid email.").max(254, "Enter a valid email."),
      name: z.string().trim().max(80, "Keep your name under 80 characters."),
      edits: z.string().trim().max(120, "Keep that under 120 characters."),
      website: z.string().max(0), // honeypot: people leave it empty
    })
    .safeParse({
      email: fd.get("email"),
      name: fd.get("name") ?? "",
      // The kinds of work they cut: chips on the form, stored as one line.
      edits: fd.getAll("edits").map(String).filter(Boolean).slice(0, 8).join(", "),
      website: fd.get("website") ?? "",
    });
  if (!parsed.success) {
    // A bot filled the hidden field: answer as if it worked, store nothing.
    if (parsed.error.issues.some((i) => i.path[0] === "website")) return { ok: "listed" };
    return { error: parsed.error.issues[0].message };
  }
  const { email, name, edits } = parsed.data;
  if (!rateLimit(`ea-form:ip:${clientIp(await headers())}`, 5, 10 * 60_000)) return { error: "Too many requests from here. Try again in a few minutes." };
  try {
    if ((await earlyAccessStatus(email)) === "account") return { ok: "account" };
    const status = await recordEarlyAccessRequest(email, "landing", name || null, edits || null);
    return { ok: status === "approved" ? "approved" : "listed" };
  } catch {
    return { error: "Couldn't save that. Try again in a moment." };
  }
}

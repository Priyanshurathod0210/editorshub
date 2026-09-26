"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/server/supabase";
import { env } from "@backend/config/env";
import type { ActionResult } from "@/components/action-form";

const creds = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email."),
  password: z.string().min(8, "Use at least 8 characters."),
});

function safeNext(next: FormDataEntryValue | null) {
  const n = String(next ?? "");
  return n.startsWith("/") && !n.startsWith("//") ? n : "/dashboard";
}

export async function signIn(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const parsed = creds.safeParse({ email: fd.get("email"), password: fd.get("password") });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) return { error: error.message === "Invalid login credentials" ? "Email or password is wrong." : error.message };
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
    options: {
      data: { full_name: parsed.data.full_name },
      emailRedirectTo: `${env.appUrl()}/auth/callback?next=/onboarding`,
    },
  });
  if (error) return { error: error.message };
  if (!data.session) return { ok: "Check your inbox to confirm your email, then come back to sign in." };
  redirect("/onboarding");
}

export async function magicLink(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const email = z.string().trim().toLowerCase().email().safeParse(fd.get("email"));
  if (!email.success) return { error: "Enter a valid email." };
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email: email.data,
    options: { emailRedirectTo: `${env.appUrl()}/auth/callback?next=${encodeURIComponent(safeNext(fd.get("next")))}`, shouldCreateUser: false },
  });
  if (error) return { error: error.message };
  return { ok: "If that email has an account, a sign-in link is on its way." };
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}

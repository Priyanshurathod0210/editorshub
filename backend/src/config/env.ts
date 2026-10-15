import "server-only";
import { earlyAccessFlag } from "../domain/early-access";

function req(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Missing env var ${name}. See README "Environment".`);
  return v;
}

export const env = {
  supabaseUrl: () => req("NEXT_PUBLIC_SUPABASE_URL"),
  supabaseAnonKey: () => req("NEXT_PUBLIC_SUPABASE_ANON_KEY"),
  supabaseServiceKey: () => req("SUPABASE_SERVICE_ROLE_KEY"),
  appUrl: () => process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000",
  rootDomain: () => process.env.NEXT_PUBLIC_ROOT_DOMAIN ?? "localhost:3000",
  resendKey: () => process.env.RESEND_API_KEY ?? "",
  emailFrom: () => process.env.EMAIL_FROM ?? "Dailie <hello@dailie.si>",
  emailAllowlist: () =>
    (process.env.EMAIL_DEV_ALLOWLIST ?? "")
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean),
  razorpayKeyId: () => process.env.RAZORPAY_KEY_ID ?? "",
  razorpayKeySecret: () => process.env.RAZORPAY_KEY_SECRET ?? "",
  razorpayWebhookSecret: () => process.env.RAZORPAY_WEBHOOK_SECRET ?? "",
  encryptionKey: () => req("APP_ENCRYPTION_KEY"),
  /** On-demand worker (docs/WORKER.md). Unset: the worker finds jobs on its own schedule. */
  workerKickUrl: () => process.env.WORKER_KICK_URL ?? "",
  workerKickSecret: () => process.env.WORKER_KICK_SECRET ?? "",
  /** New accounts need an approved email or a code (migration 0009). On unless EARLY_ACCESS=off. */
  earlyAccess: () => earlyAccessFlag(process.env.EARLY_ACCESS),
  /** Who may set up the admin console as its first owner (migration 0010). Ignored once an owner exists. */
  adminOwnerEmail: () => (process.env.ADMIN_OWNER_EMAIL ?? "").trim().toLowerCase(),
  isProd: () => process.env.NODE_ENV === "production",
  /** Dev-only fake checkout. Hard-off in production regardless of the flag. */
  simulatorEnabled: () => process.env.NODE_ENV !== "production" && process.env.PAYMENTS_SIMULATOR === "1",
};

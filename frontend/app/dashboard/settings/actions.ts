"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireEditor } from "@/server/auth";
import { attempt, check, optStr, str } from "@/server/actions";
import { createAdminClient } from "@backend/db/admin";
import { encryptSecret } from "@backend/security/crypto";
import { platformGateway, razorpay } from "@backend/payments/razorpay";
import { env } from "@backend/config/env";
import { deleteEditorAccount } from "@backend/account/account";
import type { ActionResult } from "@/components/action-form";
import type { Plan } from "@backend/db/types";

export async function savePaymentKeys(_: ActionResult, fd: FormData): Promise<ActionResult> {
  return attempt(async () => {
    const { editor } = await requireEditor();
    const keyId = str(fd, "key_id", 64);
    const secret = str(fd, "key_secret", 128);
    const webhook = str(fd, "webhook_secret", 128);
    if (!/^rzp_(test|live)_[A-Za-z0-9]{8,}$/.test(keyId)) throw new Error("Key ID should look like rzp_test_… or rzp_live_…");
    if (!secret) throw new Error("Paste the Key Secret too.");
    // Prove the keys work before storing them.
    const res = await fetch("https://api.razorpay.com/v1/orders?count=1", {
      headers: { Authorization: "Basic " + Buffer.from(`${keyId}:${secret}`).toString("base64") },
      cache: "no-store",
    });
    if (res.status === 401) throw new Error("Razorpay rejected those keys. Check you copied both correctly.");
    const admin = createAdminClient();
    const { error } = await admin.from("editor_payment_accounts").upsert({
      editor_id: editor.id,
      razorpay_key_id: keyId,
      razorpay_key_secret_enc: encryptSecret(secret),
      razorpay_webhook_secret_enc: webhook ? encryptSecret(webhook) : null,
      mode: keyId.startsWith("rzp_live_") ? "live" : "test",
      updated_at: new Date().toISOString(),
    });
    check(error);
    revalidatePath("/dashboard/settings");
    return keyId.startsWith("rzp_live_") ? "Connected in LIVE mode. Real money from now on." : "Connected in test mode.";
  });
}

export async function disconnectPayments(_: ActionResult): Promise<ActionResult> {
  return attempt(async () => {
    const { editor } = await requireEditor();
    await createAdminClient().from("editor_payment_accounts").delete().eq("editor_id", editor.id);
    revalidatePath("/dashboard/settings");
    return "Disconnected.";
  });
}

export async function saveBusiness(_: ActionResult, fd: FormData): Promise<ActionResult> {
  return attempt(async () => {
    const { supabase, editor } = await requireEditor();
    const prefix = str(fd, "invoice_prefix", 10).toUpperCase().replace(/[^A-Z0-9]/g, "") || "INV";
    const gstin = optStr(fd, "gstin", 15)?.toUpperCase() ?? null;
    if (gstin && !/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(gstin)) throw new Error("That GSTIN doesn't look valid.");
    const { error } = await supabase
      .from("editors")
      .update({
        invoice_prefix: prefix,
        gstin,
        business_address: optStr(fd, "business_address", 500),
        default_overage_policy: str(fd, "default_overage_policy") || editor.default_overage_policy,
        default_rollover_policy: str(fd, "default_rollover_policy") || editor.default_rollover_policy,
        default_cancel_policy: str(fd, "default_cancel_policy") || editor.default_cancel_policy,
      })
      .eq("id", editor.id);
    check(error);
    revalidatePath("/dashboard/settings");
  });
}

/** Start (or switch) the editor's platform subscription via Razorpay. */
export async function subscribePlan(planKey: string, _: ActionResult): Promise<ActionResult> {
  let dest: string | null = null;
  const res = await attempt(async () => {
    const { editor, user } = await requireEditor();
    const admin = createAdminClient();
    const { data: plan } = await admin.from("plans").select("*").eq("key", planKey).eq("active", true).single<Plan>();
    if (!plan) throw new Error("Unknown plan.");
    const gw = platformGateway();
    if (!gw) {
      if (env.simulatorEnabled()) {
        await admin
          .from("editor_subscriptions")
          .update({ plan_key: plan.key, status: "active", current_period_end: new Date(Date.now() + 30 * 86400000).toISOString(), updated_at: new Date().toISOString() })
          .eq("editor_id", editor.id);
        revalidatePath("/dashboard", "layout");
        return `Simulated: now on ${plan.name} for 30 days (development only, no Razorpay keys set).`;
      }
      throw new Error("Plan billing isn't configured yet.");
    }
    let rzpPlan = plan.razorpay_plan_id;
    if (!rzpPlan) {
      rzpPlan = (await razorpay.createPlan(gw, { name: `Dailies ${plan.name}`, amount: plan.price_paise, period: plan.interval, notes: { plan_key: plan.key } })).id;
      await admin.from("plans").update({ razorpay_plan_id: rzpPlan }).eq("key", plan.key);
    }
    const sub = await razorpay.createSubscription(gw, {
      planId: rzpPlan,
      notes: { kind: "platform", editor_id: editor.id, plan_key: plan.key },
      notifyEmail: user.email ?? undefined,
    });
    await admin.from("editor_subscriptions").update({ razorpay_subscription_id: sub.id, updated_at: new Date().toISOString() }).eq("editor_id", editor.id);
    if (!sub.short_url) throw new Error("Razorpay didn't return a checkout link.");
    dest = sub.short_url;
  });
  if (dest) redirect(dest);
  return res;
}

export async function cancelPlan(_: ActionResult): Promise<ActionResult> {
  return attempt(async () => {
    const { editor } = await requireEditor();
    const admin = createAdminClient();
    const { data: sub } = await admin.from("editor_subscriptions").select("*").eq("editor_id", editor.id).single();
    const gw = platformGateway();
    if (sub?.razorpay_subscription_id && gw) await razorpay.cancelSubscription(gw, sub.razorpay_subscription_id, true);
    await admin.from("editor_subscriptions").update({ cancel_at_period_end: true, updated_at: new Date().toISOString() }).eq("editor_id", editor.id);
    revalidatePath("/dashboard/settings");
    return "Your plan will end at the close of this billing period. Clients keep access to everything they've paid for.";
  });
}

export async function deleteAccount(_: ActionResult, fd: FormData): Promise<ActionResult> {
  let done = false;
  const res = await attempt(async () => {
    const { supabase, editor, user } = await requireEditor();
    if (str(fd, "confirm", 40).toLowerCase() !== editor.slug) throw new Error(`Type ${editor.slug} to confirm.`);
    await deleteEditorAccount(editor.id, user.id);
    await supabase.auth.signOut();
    done = true;
  });
  if (done) redirect("/?deleted=1");
  return res;
}

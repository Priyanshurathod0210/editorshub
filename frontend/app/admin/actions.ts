"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { requirePlatformAdmin } from "@/server/auth";
import { attempt, str } from "@/server/actions";
import { createAdminClient } from "@backend/db/admin";
import { kickWorker } from "@backend/delivery/worker-kick";
import type { ActionResult } from "@/components/action-form";

async function audit(actor: string, action: string, editorId: string, meta: Record<string, unknown>) {
  await createAdminClient().from("audit_log").insert({ editor_id: editorId, actor, action, target: editorId, meta });
}

export async function setSuspended(editorId: string, suspended: boolean) {
  const { user } = await requirePlatformAdmin();
  await createAdminClient().from("editors").update({ suspended }).eq("id", editorId);
  await audit(`admin:${user.id}`, suspended ? "admin.suspend" : "admin.unsuspend", editorId, {});
  revalidatePath("/admin");
}

export async function overridePlan(editorId: string, _: ActionResult, fd: FormData): Promise<ActionResult> {
  return attempt(async () => {
    const { user } = await requirePlatformAdmin();
    const plan = str(fd, "plan_key");
    const status = str(fd, "status");
    const days = Number(str(fd, "days")) || 30;
    if (!["portfolio", "studio", "pro"].includes(plan) || !["trialing", "active", "past_due", "cancelled", "expired"].includes(status)) throw new Error("Bad values.");
    const end = new Date(Date.now() + days * 86400000).toISOString();
    await createAdminClient()
      .from("editor_subscriptions")
      .update({ plan_key: plan, status, current_period_end: end, trial_ends_at: status === "trialing" ? end : null, updated_at: new Date().toISOString() })
      .eq("editor_id", editorId);
    await audit(`admin:${user.id}`, "admin.plan_override", editorId, { plan, status, days });
    revalidatePath("/admin");
    return "Plan updated.";
  });
}

export async function retryJob(jobId: string) {
  await requirePlatformAdmin();
  const admin = createAdminClient();
  const { data: j } = await admin.from("processing_jobs").update({ status: "pending", attempts: 0, last_error: null, locked_at: null }).eq("id", jobId).select("version_id").single();
  if (j) await admin.from("deliverable_versions").update({ processing: "pending", processing_error: null }).eq("id", j.version_id);
  after(kickWorker);
  revalidatePath("/admin");
}

/** Problems (feedback_reports): mark resolved, or reopen. */
export async function setReportResolved(reportId: string, resolved: boolean) {
  const { user } = await requirePlatformAdmin();
  const admin = createAdminClient();
  const { data } = await admin
    .from("feedback_reports")
    .update({ status: resolved ? "resolved" : "open", resolved_at: resolved ? new Date().toISOString() : null })
    .eq("id", reportId)
    .select("editor_id")
    .maybeSingle();
  if (data) {
    await admin.from("audit_log").insert({ editor_id: data.editor_id, actor: `admin:${user.id}`, action: resolved ? "admin.problem_resolve" : "admin.problem_reopen", target: reportId, meta: {} });
  }
  revalidatePath("/admin");
}

/** Errors (error_events): mark a group resolved, or reopen it. A resolved group reopens by itself when it happens again. */
export async function setErrorResolved(errorId: string, resolved: boolean) {
  const { user } = await requirePlatformAdmin();
  const admin = createAdminClient();
  const { data } = await admin.from("error_events").update({ resolved }).eq("id", errorId).select("editor_id").maybeSingle();
  if (data) {
    await admin.from("audit_log").insert({ editor_id: data.editor_id, actor: `admin:${user.id}`, action: resolved ? "admin.error_resolve" : "admin.error_reopen", target: errorId, meta: {} });
  }
  revalidatePath("/admin");
}

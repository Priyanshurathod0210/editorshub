"use server";

import { headers } from "next/headers";
import { requireEditor } from "@/server/auth";
import { attempt, str } from "@/server/actions";
import { createAdminClient } from "@backend/db/admin";
import { cleanPath } from "@backend/observability/errors";
import { rateLimit } from "@backend/security/rate-limit";
import type { ActionResult } from "@/components/action-form";

const PER_DAY = 20;

/**
 * "Report a problem" from the dashboard. Lands in /admin (Problems); no email.
 * The editor is checked first, then the service role writes the row (editors
 * have no insert grant on feedback_reports). Limits: 5 per 10 minutes per
 * person on this instance, and 20 a day across every instance (counted in
 * the table itself).
 */
export async function reportProblem(_: ActionResult, fd: FormData): Promise<ActionResult> {
  return attempt(async () => {
    const { user, editor } = await requireEditor();
    const message = str(fd, "message", 2000);
    if (message.length < 3) throw new Error("Tell us a little about what went wrong.");
    if (!rateLimit(`feedback:${user.id}`, 5, 10 * 60_000)) throw new Error("That's a lot of reports in a short time. Give it a few minutes and try again.");

    const admin = createAdminClient();
    const since = new Date(Date.now() - 24 * 60 * 60_000).toISOString();
    const { count } = await admin.from("feedback_reports").select("id", { count: "exact", head: true }).eq("user_id", user.id).gte("created_at", since);
    if ((count ?? 0) >= PER_DAY) throw new Error("You've sent a lot of reports today. We're on them; try again tomorrow if something new comes up.");

    const ua = (await headers()).get("user-agent");
    const { error } = await admin.from("feedback_reports").insert({
      editor_id: editor.id,
      user_id: user.id,
      path: cleanPath(str(fd, "path", 1000)),
      message,
      user_agent: ua ? ua.slice(0, 400) : null,
    });
    if (error) throw new Error("We couldn't send that. Try again in a moment.");
    return "Thanks. We've got it and will look into it.";
  });
}

import "server-only";
import { env } from "../config/env";

/**
 * Wakes an on-demand worker (Modal, see modal/worker.py) right after a job is
 * queued, so a preview starts in seconds instead of at the next scheduled
 * check. Best effort: without WORKER_KICK_URL, or if the call fails, the
 * worker still finds the job on its next check (every 5 minutes).
 * Call it inside `after()` so the editor never waits on it.
 */
export async function kickWorker() {
  const url = env.workerKickUrl();
  if (!url) return;
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { Authorization: `Bearer ${env.workerKickSecret()}` },
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) console.error(`[worker-kick] ${res.status}`);
  } catch (e) {
    console.error("[worker-kick]", e instanceof Error ? e.message : e);
  }
}

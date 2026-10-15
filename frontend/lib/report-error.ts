/**
 * Send an error an error boundary caught to /api/errors, so it shows up in
 * the platform admin. Browser only; fire and forget; never throws.
 *
 * Errors that carry a digest were thrown on the server and were already
 * recorded there (instrumentation.ts), so they aren't sent twice. Each page
 * load sends at most five reports, and the same error only once.
 */
export type Boundary = "root" | "dashboard" | "portal" | "global";

const sent = new Set<string>();
const MAX_PER_PAGE = 5;

export function reportClientError(error: Error & { digest?: string }, boundary: Boundary) {
  try {
    if (typeof window === "undefined" || error?.digest) return;
    const message = String(error?.message ?? error ?? "").slice(0, 2000);
    const key = `${boundary}:${message}`;
    if (sent.has(key) || sent.size >= MAX_PER_PAGE) return;
    sent.add(key);
    const body = JSON.stringify({
      message,
      stack: typeof error?.stack === "string" ? error.stack.slice(0, 12_000) : undefined,
      path: window.location.pathname.slice(0, 1000),
      boundary,
    });
    void fetch("/api/errors", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
      keepalive: true,
      credentials: "same-origin",
    }).catch(() => undefined);
  } catch {
    // Reporting must never make a broken page worse.
  }
}

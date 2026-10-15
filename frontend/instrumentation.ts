import type { Instrumentation } from "next";

/**
 * Server error tracking (node_modules/next/dist/docs: instrumentation.md).
 * Every error the Next server captures (rendering, route handlers, server
 * actions, the proxy) is recorded in error_events, grouped by fingerprint,
 * and shows up in /admin. The recorder cleans and truncates its input, drops
 * query strings and tokens, and never throws.
 */
export const onRequestError: Instrumentation.onRequestError = async (err, request, context) => {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  try {
    const { recordServerError } = await import("./server/error-recorder");
    await recordServerError(err, request.path, context.routeType);
  } catch {
    // Never let error tracking become the error.
  }
};

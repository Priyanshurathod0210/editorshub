import "server-only";
import { describe } from "@backend/observability/errors";
import { recordError } from "@backend/observability/record";
import { rateLimit } from "@backend/security/rate-limit";

/** Control flow that Next signals with thrown values; not errors anyone hit. */
const CONTROL = /^(NEXT_|DYNAMIC_SERVER_USAGE|BAILOUT_TO_CLIENT_SIDE_RENDERING)/;

/**
 * Called from instrumentation.ts#onRequestError. Capped per instance so a
 * page failing on every request can't turn into a write storm: past 120 a
 * minute, sightings are dropped (the group already exists and is visible).
 */
export async function recordServerError(err: unknown, path: string, routeType: string) {
  const { message, stack, digest } = describe(err);
  if (digest && CONTROL.test(digest)) return;
  // A dead or revoked client link (PortalError) is an expected answer, not a bug.
  if (/^portal:(invalid|expired|revoked|suspended)$/.test(message)) return;
  if (!rateLimit("error-events:server", 120, 60_000)) return;
  await recordError({
    source: "server",
    message: routeType && routeType !== "render" ? `[${routeType}] ${message}` : message,
    stack,
    path,
    digest,
  });
}

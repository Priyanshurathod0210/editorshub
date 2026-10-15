import "server-only";
import { createAdminClient } from "../db/admin";
import { recordErrorWith, type ErrorInput } from "./errors";

/**
 * Record an error sighting in error_events with the service role. Callers
 * have already decided the input is worth keeping (validated, rate-limited);
 * this cleans, fingerprints and truncates it. Never throws.
 */
export async function recordError(input: ErrorInput): Promise<boolean> {
  let client;
  try {
    client = createAdminClient();
  } catch (e) {
    // Supabase isn't configured (a local build without env): nothing to record into.
    console.error("[error-events] not recorded:", e instanceof Error ? e.message : String(e));
    return false;
  }
  return recordErrorWith(client, input);
}

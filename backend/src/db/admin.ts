import "server-only";
import { createClient } from "@supabase/supabase-js";
import { env } from "../config/env";

/**
 * Service-role client. Bypasses RLS. Only ever used on the server, and only
 * after the caller's identity (editor session, client token, or verified
 * payment signature) has been checked. Never import from a client component.
 */
export function createAdminClient() {
  return createClient(env.supabaseUrl(), env.supabaseServiceKey(), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/** Call a service-role-only SQL function and throw a readable error. */
export async function rpc<T = unknown>(fn: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await createAdminClient().rpc(fn, args);
  if (error) throw new AppError(error.message, 400);
  return data as T;
}

export class AppError extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}

/**
 * Error tracking: shaping an error into a row of `error_events` (0008).
 *
 * Everything here is pure, so the web app, the worker and the tests share it.
 * The rules:
 *   - the server computes the fingerprint; a browser never chooses its group;
 *   - secrets never land in the table: tokens, keys, JWTs, emails and
 *     anything that looks like `password=...` are redacted, query strings are
 *     dropped, and portal and order tokens in paths become placeholders;
 *   - everything is truncated to the column limits;
 *   - recording never throws: an error in the error recorder is swallowed.
 */
import { createHash } from "node:crypto";

export type ErrorSource = "server" | "client" | "worker";

export type ErrorInput = {
  source: ErrorSource;
  message: string;
  stack?: string | null;
  path?: string | null;
  digest?: string | null;
  editorId?: string | null;
};

export type ErrorRow = {
  p_fingerprint: string;
  p_source: ErrorSource;
  p_message: string;
  p_stack: string | null;
  p_path: string | null;
  p_digest: string | null;
  p_editor: string | null;
};

export const LIMITS = { message: 1000, stack: 8000, stackLines: 40, path: 500, digest: 100 } as const;

const UUID = /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi;
const IS_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Redact anything that could be a credential or personal data. */
export function scrub(text: string): string {
  return (
    text
      // Query strings on URLs (sign-in codes, signed links)
      .replace(/(https?:\/\/[^\s?#"')]+)\?[^\s"')]*/g, "$1?[query]")
      // JWTs (Supabase access tokens, service keys)
      .replace(/\beyJ[A-Za-z0-9_-]{6,}\.[A-Za-z0-9_-]{6,}\.[A-Za-z0-9_-]{6,}/g, "[jwt]")
      // Razorpay keys and similar prefixed keys
      .replace(/\b(rzp|sk|pk|re|whsec)_(live_|test_)?[A-Za-z0-9]{8,}/g, "[key]")
      .replace(/\b(bearer|basic)\s+[A-Za-z0-9._~+/=-]{6,}/gi, "$1 [redacted]")
      // name=value and "name": "value" where the name sounds secret
      .replace(
        /((?:secret|token|password|passwd|pwd|api[_-]?key|apikey|access[_-]?key|signature|authorization|cookie|otp)["']?\s*[:=]\s*["']?)[^\s"'&,;)}]{3,}/gi,
        "$1[redacted]",
      )
      .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, "[email]")
      // Long opaque strings (portal tokens are 43 base64url characters); UUIDs stay readable.
      .replace(/[A-Za-z0-9_-]{32,}/g, (m) => (IS_UUID.test(m) ? m : "[redacted]"))
  );
}

/**
 * A path fit to store: pathname only (no origin, query or hash), client
 * portal and order tokens replaced, scrubbed and truncated.
 */
export function cleanPath(raw: string | null | undefined): string | null {
  if (!raw || typeof raw !== "string") return null;
  let p = raw.trim();
  try {
    if (/^[a-z][a-z0-9+.-]*:\/\//i.test(p)) p = new URL(p).pathname;
  } catch {
    return null;
  }
  p = p.split(/[?#]/)[0];
  if (!p.startsWith("/")) p = `/${p}`;
  p = p.replace(/^\/(c|o)\/[^/]+/, "/$1/[token]");
  return scrub(p).slice(0, LIMITS.path) || null;
}

/** Stack fit to store: scrubbed, at most 40 lines and 8000 characters. */
export function cleanStack(raw: string | null | undefined): string | null {
  if (!raw || typeof raw !== "string") return null;
  const lines = scrub(raw).split("\n").slice(0, LIMITS.stackLines);
  return lines.join("\n").slice(0, LIMITS.stack) || null;
}

export function cleanMessage(raw: unknown): string {
  const m = typeof raw === "string" ? raw : raw == null ? "" : String(raw);
  return scrub(m.replace(/\s+/g, " ").trim()).slice(0, LIMITS.message) || "(no message)";
}

/** The first stack frame that names code, without line numbers, hashes or origins. */
export function topFrame(stack: string | null | undefined): string {
  if (!stack) return "";
  const frame = stack
    .split("\n")
    .map((l) => l.trim())
    .find((l) => l.startsWith("at ") || /@\S+:\d+/.test(l));
  if (!frame) return "";
  return frame
    .replace(/https?:\/\/[^/\s)]+/g, "")
    .replace(/\?[^\s):]*/g, "")
    .replace(/:\d+(:\d+)?/g, "")
    .replace(/(?<![a-z0-9])(?=[0-9a-f]*\d)[0-9a-f]{6,}(?![a-z0-9])/gi, "H");
}

/** Message with the parts that vary between occurrences (ids, numbers, quoted values) folded. */
export function normalizeMessage(message: string): string {
  return message
    .toLowerCase()
    .replace(UUID, ":id")
    .replace(/"[^"]{0,200}"|'[^']{0,200}'/g, "'…'")
    .replace(/\b0x[0-9a-f]+\b/g, "N")
    .replace(/\d+(\.\d+)?/g, "N")
    .replace(/\s+/g, " ")
    .trim();
}

/** Same kind of error at the same place: same group. */
export function fingerprint(source: ErrorSource, message: string, stack?: string | null): string {
  return createHash("sha256")
    .update(`${source}\n${normalizeMessage(message)}\n${topFrame(stack)}`)
    .digest("hex")
    .slice(0, 32);
}

/** Arguments for record_error_event(). */
export function toErrorRow(input: ErrorInput): ErrorRow {
  const message = cleanMessage(input.message);
  const stack = cleanStack(input.stack);
  const digest = typeof input.digest === "string" ? input.digest.replace(/[^A-Za-z0-9_-]/g, "").slice(0, LIMITS.digest) || null : null;
  const editor = typeof input.editorId === "string" && IS_UUID.test(input.editorId) ? input.editorId : null;
  return {
    p_fingerprint: fingerprint(input.source, message, stack),
    p_source: input.source,
    p_message: message,
    p_stack: stack,
    p_path: cleanPath(input.path),
    p_digest: digest,
    p_editor: editor,
  };
}

/** Message and stack from whatever was thrown. */
export function describe(err: unknown): { message: string; stack: string | null; digest: string | null } {
  if (err instanceof Error) {
    const digest = "digest" in err && typeof (err as { digest?: unknown }).digest === "string" ? (err as { digest: string }).digest : null;
    return { message: `${err.name && err.name !== "Error" ? `${err.name}: ` : ""}${err.message}`, stack: err.stack ?? null, digest };
  }
  if (err && typeof err === "object" && "message" in err) {
    return { message: String((err as { message: unknown }).message), stack: null, digest: null };
  }
  return { message: String(err), stack: null, digest: null };
}

type RpcClient = { rpc: (fn: string, args: Record<string, unknown>) => PromiseLike<{ error: { message: string } | null }> };

/**
 * Record one sighting through a service-role client. Never throws, and gives
 * up after a few seconds so a slow database can't hold a request or a job.
 */
export async function recordErrorWith(client: RpcClient, input: ErrorInput): Promise<boolean> {
  try {
    const row = toErrorRow(input);
    const timeout = new Promise<{ error: { message: string } }>((resolve) => {
      const t = setTimeout(() => resolve({ error: { message: "timed out" } }), 4000);
      (t as { unref?: () => void }).unref?.();
    });
    const { error } = await Promise.race([client.rpc("record_error_event", row), timeout]);
    if (error) console.error("[error-events] not recorded:", error.message);
    return !error;
  } catch (e) {
    console.error("[error-events] not recorded:", e instanceof Error ? e.message : String(e));
    return false;
  }
}

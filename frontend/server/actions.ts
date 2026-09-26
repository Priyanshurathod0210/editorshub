import "server-only";
import type { ActionResult } from "@/components/action-form";

/** Wrap a server action body so thrown errors become an inline form error. */
export async function attempt(fn: () => Promise<string | void>): Promise<ActionResult> {
  try {
    const ok = await fn();
    return { ok: ok ?? "Saved." };
  } catch (e) {
    // Let Next's redirect()/notFound() propagate.
    if (e && typeof e === "object" && "digest" in e && String((e as { digest: unknown }).digest).startsWith("NEXT_")) throw e;
    const msg = e instanceof Error ? e.message : "Something went wrong.";
    return { error: msg.replace(/^.*?ERROR:\s*/, "") };
  }
}

export function str(fd: FormData, key: string, max = 2000): string {
  return String(fd.get(key) ?? "").trim().slice(0, max);
}

export function optStr(fd: FormData, key: string, max = 2000): string | null {
  const s = str(fd, key, max);
  return s === "" ? null : s;
}

export function must<T>(v: T | null | undefined, msg: string): T {
  if (v === null || v === undefined || v === "") throw new Error(msg);
  return v;
}

export function check(error: { message: string } | null) {
  if (error) throw new Error(error.message);
}

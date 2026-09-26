import "server-only";

/**
 * Tiny in-memory fixed-window limiter for public forms. Per-instance only;
 * good enough to blunt casual abuse. Swap for Upstash/Redis when running
 * several instances (noted in SECURITY.md).
 */
const hits = new Map<string, { n: number; reset: number }>();

export function rateLimit(key: string, max: number, windowMs: number) {
  const now = Date.now();
  const h = hits.get(key);
  if (!h || h.reset < now) {
    hits.set(key, { n: 1, reset: now + windowMs });
    if (hits.size > 10_000) for (const [k, v] of hits) if (v.reset < now) hits.delete(k);
    return true;
  }
  h.n += 1;
  return h.n <= max;
}

export function clientIp(h: Headers) {
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown";
}

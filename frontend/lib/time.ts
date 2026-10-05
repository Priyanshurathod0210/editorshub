/**
 * Request-time clock for Server Components. (Calling Date.now() directly in a
 * component body trips the React purity lint; server components render once
 * per request, so reading the clock here is intended.)
 */
export function requestNow() {
  return Date.now();
}

/** "Today", "Yesterday", "3 days ago", then a short date (India time). */
export function dayAgo(iso: string | null | undefined) {
  if (!iso) return "-";
  const tz = { timeZone: "Asia/Kolkata" } as const;
  const day = (t: number) => new Date(t).toLocaleDateString("en-CA", tz);
  const now = requestNow();
  const then = new Date(iso).getTime();
  const d = Math.round((Date.parse(day(now)) - Date.parse(day(then))) / 86400000);
  if (d <= 0) return "Today";
  if (d === 1) return "Yesterday";
  if (d < 7) return `${d} days ago`;
  return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", ...tz });
}

export function daysUntil(iso: string) {
  return Math.max(0, Math.ceil((new Date(iso).getTime() - requestNow()) / 86400000));
}

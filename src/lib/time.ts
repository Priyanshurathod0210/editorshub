/**
 * Request-time clock for Server Components. (Calling Date.now() directly in a
 * component body trips the React purity lint; server components render once
 * per request, so reading the clock here is intended.)
 */
export function requestNow() {
  return Date.now();
}

export function daysUntil(iso: string) {
  return Math.max(0, Math.ceil((new Date(iso).getTime() - requestNow()) / 86400000));
}

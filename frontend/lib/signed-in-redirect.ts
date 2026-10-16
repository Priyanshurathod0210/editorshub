/** Pages a signed-in editor never needs: the landing page and the sign-in / sign-up forms. */
export const SIGNED_IN_ENTRY = ["/", "/login", "/signup"];

/**
 * Where a signed-in visitor of an entry page goes instead: a same-site
 * `?next=` path (as the sign-in form would have used), else the dashboard.
 * Never another origin, and never back to an entry page (no loops).
 */
export function signedInDestination(url: URL): URL {
  const dash = new URL("/dashboard", url.origin);
  const next = url.searchParams.get("next");
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return dash;
  const dest = new URL(next, url.origin);
  return dest.origin === url.origin && !SIGNED_IN_ENTRY.includes(dest.pathname) ? dest : dash;
}

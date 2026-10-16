import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { classifyHost } from "@backend/domain/tenant";
import { SIGNED_IN_ENTRY, signedInDestination } from "@/lib/signed-in-redirect";
import { ADMIN_RENEW_MS, ADMIN_UNLOCK_COOKIE, adminUnlockCookieOptions, adminUnlockKey, readAdminUnlock, signAdminUnlock } from "@backend/security/admin-unlock";

/**
 * 1. Editor sites: <slug>.<root> and custom domains are rewritten to /s/<site>/…
 * 2. Platform: refreshes the Supabase session cookie and does an optimistic
 *    redirect to /login for signed-out users on private areas. Real
 *    authorisation happens again in each layout / action (never trust this alone).
 */
export async function proxy(request: NextRequest) {
  const url = request.nextUrl;
  const root = process.env.NEXT_PUBLIC_ROOT_DOMAIN ?? "localhost:3000";
  const host = classifyHost(request.headers.get("host"), root);

  if (host.kind !== "platform") {
    if (url.pathname.startsWith("/api/")) return NextResponse.next();
    const site = host.kind === "subdomain" ? host.slug : host.host;
    const rewritten = url.clone();
    rewritten.pathname = `/s/${encodeURIComponent(site)}${url.pathname === "/" ? "" : url.pathname}`;
    return NextResponse.rewrite(rewritten);
  }

  // Supabase falls back to the Site URL ("/") when an email link's redirect
  // isn't allow-listed; finish the sign-in instead of dropping the code.
  if (url.pathname === "/" && url.searchParams.has("code")) {
    const cb = url.clone();
    cb.pathname = "/auth/callback";
    if (!cb.searchParams.has("next")) cb.searchParams.set("next", "/dashboard");
    return NextResponse.redirect(cb);
  }

  let response = NextResponse.next({ request });
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(toSet) {
          toSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          toSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    },
  );
  const { data } = await supabase.auth.getUser();

  // Signed-in people skip the landing page and the sign-in / sign-up forms.
  // Supabase keeps the session in persistent cookies (refreshed just above),
  // so this survives a browser restart until the session expires or they
  // sign out (signOut clears the cookies). getUser() checks the token with
  // Supabase, so an expired or revoked session lands here as signed out.
  // The dashboard layout still authorises every request on its own.
  if (data.user && SIGNED_IN_ENTRY.includes(url.pathname)) {
    return withCookies(NextResponse.redirect(signedInDestination(url)), response);
  }

  const isPrivate = ["/dashboard", "/admin", "/onboarding"].some((p) => url.pathname.startsWith(p));
  if (isPrivate && !data.user) {
    const login = url.clone();
    login.pathname = "/login";
    login.search = `?next=${encodeURIComponent(url.pathname + url.search)}`;
    return NextResponse.redirect(login);
  }
  if (url.pathname.startsWith("/admin") && data.user) renewAdminUnlock(request, response, data.user.id);
  return response;
}

/** A redirect must carry any session cookies Supabase just refreshed. */
function withCookies(redirect: NextResponse, from: NextResponse) {
  for (const c of from.cookies.getAll()) redirect.cookies.set(c);
  return redirect;
}

/**
 * The admin console locks after 15 idle minutes (D-37). While someone uses
 * it, push "last used" forward on the unlock cookie. Only a cookie that is
 * still valid for this user is renewed; the server checks it again, with
 * team membership and Lock, on every admin page and action (server/admin.ts).
 */
function renewAdminUnlock(request: NextRequest, response: NextResponse, uid: string) {
  const raw = request.cookies.get(ADMIN_UNLOCK_COOKIE)?.value;
  const secret = process.env.APP_ENCRYPTION_KEY;
  if (!raw || !secret) return;
  try {
    const key = adminUnlockKey(secret);
    const now = Date.now();
    const u = readAdminUnlock(key, raw, uid, now);
    if (u && now - u.seen >= ADMIN_RENEW_MS) {
      response.cookies.set(ADMIN_UNLOCK_COOKIE, signAdminUnlock(key, { ...u, seen: now }), adminUnlockCookieOptions);
    }
  } catch {
    // A bad key is reported by the server's own check; never block the request here.
  }
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|woff2?|mp4)$).*)"],
};

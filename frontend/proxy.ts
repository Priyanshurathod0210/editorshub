import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { classifyHost } from "@backend/domain/tenant";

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

  const isPrivate = ["/dashboard", "/admin", "/onboarding"].some((p) => url.pathname.startsWith(p));
  if (isPrivate && !data.user) {
    const login = url.clone();
    login.pathname = "/login";
    login.search = `?next=${encodeURIComponent(url.pathname + url.search)}`;
    return NextResponse.redirect(login);
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|woff2?|mp4)$).*)"],
};

/**
 * Host -> tenant resolution, shared by proxy.ts and server code.
 *   <slug>.<root>          editor site
 *   <root> / www.<root>    the platform itself
 *   anything else          an editor's custom domain
 */
export type HostKind = { kind: "platform" } | { kind: "subdomain"; slug: string } | { kind: "custom"; host: string };

export function classifyHost(rawHost: string | null, rootDomain: string): HostKind {
  const host = (rawHost ?? "").toLowerCase().replace(/\.$/, "");
  const root = rootDomain.toLowerCase();
  if (!host || host === root || host === `www.${root}`) return { kind: "platform" };
  // Vercel preview URLs and bare IPs are the platform.
  if (host.endsWith(".vercel.app") || /^\d+\.\d+\.\d+\.\d+(:\d+)?$/.test(host) || host.startsWith("localhost")) {
    if (!host.endsWith(`.${root}`)) return { kind: "platform" };
  }
  if (host.endsWith(`.${root}`)) {
    const slug = host.slice(0, -(root.length + 1));
    if (slug && !slug.includes(".")) return { kind: "subdomain", slug };
    return { kind: "platform" };
  }
  return { kind: "custom", host: host.replace(/:\d+$/, "") };
}

export function siteUrl(slug: string, rootDomain: string, appUrl: string) {
  const proto = appUrl.startsWith("https") ? "https" : "http";
  return `${proto}://${slug}.${rootDomain}`;
}

export const SLUG_RE = /^[a-z0-9](?:[a-z0-9-]{1,30}[a-z0-9])$/;

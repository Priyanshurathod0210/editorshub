import type { GlyphName } from "@/components/icons/glyphs";
import { SHOP_ENABLED } from "@backend/config/features";

/** The dashboard's places, shared by the sidebar, the phone tab bar and the command palette. */
/** `soon`: shown with a quiet "Soon" label and not as a link (a place that isn't open yet). */
export type NavItem = { href: string; label: string; icon: GlyphName; badge?: "needs" | "unread"; keywords?: string; soon?: boolean };

export const NAV: { group: string; items: NavItem[] }[] = [
  {
    group: "Desk",
    items: [
      { href: "/dashboard", label: "Overview", icon: "overview", keywords: "home desk today" },
      { href: "/dashboard/reviews", label: "Reviews", icon: "note", badge: "needs", keywords: "feedback notes comments change requests cuts versions" },
      { href: "/dashboard/clients", label: "Clients", icon: "clients", keywords: "deliveries review links" },
      { href: "/dashboard/invoices", label: "Invoices", icon: "invoices", keywords: "billing money payments" },
      { href: "/dashboard/messages", label: "Messages", icon: "messages", badge: "unread", keywords: "inbox contact enquiries" },
    ],
  },
  {
    group: "Site",
    items: [
      { href: "/dashboard/site", label: "Site", icon: "site", keywords: "portfolio template palette publish domain" },
      { href: "/dashboard/work", label: "Work", icon: "work", keywords: "projects portfolio reel" },
      { href: "/dashboard/shop", label: "Shop", icon: "shop", keywords: "products luts presets", soon: !SHOP_ENABLED },
    ],
  },
  { group: "Account", items: [{ href: "/dashboard/settings", label: "Settings", icon: "settings", keywords: "profile razorpay payments plan billing" }] },
];

export const NAV_ITEMS = NAV.flatMap((g) => g.items);

/** The four places a phone keeps under the thumb; everything else is in the palette. */
// Reviews took Messages' place (2026-10-16): client feedback is the daily work; enquiries are in More.
export const BAR_ITEMS = ["/dashboard", "/dashboard/reviews", "/dashboard/clients", "/dashboard/invoices"];

// Deeper screens that belong to a nav item without sharing its path prefix.
const ALIASES: [string, string][] = [
  ["/dashboard/engagements", "/dashboard/clients"],
  ["/dashboard/deliverables", "/dashboard/clients"],
];

/** The nav item a path belongs to ("" when none). */
export function activeHref(path: string) {
  for (const [prefix, href] of ALIASES) if (path.startsWith(prefix)) return href;
  return (
    NAV_ITEMS.map((l) => l.href)
      .filter((h) => (h === "/dashboard" ? path === h : path === h || path.startsWith(h + "/")))
      .sort((a, b) => b.length - a.length)[0] ?? ""
  );
}

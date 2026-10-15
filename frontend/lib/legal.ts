/**
 * Facts the legal pages and every footer share, kept in one place so the
 * policies, the footers and the contact page never disagree.
 */

export const LEGAL = {
  operator: "Priyanshu Rathod",
  site: "https://dailie.si",
  support: "hello@dailie.si",
  founder: "priyanshu@dailie.si",
  /** ISO date for <time>, and how it reads. */
  updated: "2026-10-12",
  updatedLabel: "12 October 2026",
} as const;

/** Every policy page, in reading order. `short` is the footer label. */
export const LEGAL_PAGES = [
  { href: "/legal/terms", label: "Terms and conditions", short: "Terms" },
  { href: "/legal/privacy", label: "Privacy policy", short: "Privacy" },
  { href: "/legal/refunds", label: "Refunds and cancellation", short: "Refunds" },
  { href: "/legal/shipping", label: "Shipping and delivery", short: "Delivery" },
  { href: "/legal/contact", label: "Contact us", short: "Contact" },
] as const;

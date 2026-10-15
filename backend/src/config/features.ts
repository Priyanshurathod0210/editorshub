/**
 * Product switches. Plain constants with no environment access, so they are
 * safe to import from server code and from client components alike.
 */

/**
 * The editors' shop (products, orders, the public shop page and checkout).
 * Off while it is "coming soon": the dashboard shows Shop as "Soon" and not
 * as a link, /dashboard/shop shows a coming-soon screen, shop actions and
 * new checkouts refuse, and editor sites hide the shop. All shop code, tables
 * and data stay as they are; set this to true to switch it back on.
 * Orders already paid keep working (verification, webhooks, download links).
 */
export const SHOP_ENABLED = false;

/** The message every shop entry point gives while the shop is switched off. */
export const SHOP_SOON_MESSAGE = "The shop is coming soon. It isn't open yet.";

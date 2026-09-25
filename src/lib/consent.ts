/**
 * The open-tab waiver. It protects the PLATFORM (we're not a party to the
 * editor-client payment arrangement). It is not a payment guarantee for the
 * editor; their real protection is the watermark lock. See DECISIONS.md D-05.
 */
export const CONSENT_VERSION = "open-tab-v1";

export const CONSENT_POINTS = [
  "This project has no fixed number of videos. Your editor shows the price of each video when it's shared with you, and bundles them into invoices when they choose.",
  "Previews are watermarked. Full-quality files unlock once the invoice covering them is paid.",
  "Dailies provides the review and payment tools only. It is not a party to your agreement with your editor and isn't responsible for the work, the pricing, or payments between you.",
];

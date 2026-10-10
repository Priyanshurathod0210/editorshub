import type { NextConfig } from "next";
import path from "node:path";

// The repo-root .env.local is loaded by scripts/next.mjs and scripts/dev.mjs
// before Next starts (Next only looks for env files inside this folder).
const repoRoot = path.join(__dirname, "..");
const isProd = process.env.NODE_ENV === "production";
const supabase = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
// Browsers upload straight to the S3 endpoint (Backblaze B2), see backend/src/storage.
const s3 = (() => {
  try {
    return process.env.S3_ENDPOINT ? new URL(/^https?:\/\//.test(process.env.S3_ENDPOINT) ? process.env.S3_ENDPOINT : `https://${process.env.S3_ENDPOINT}`).origin : "";
  } catch {
    return "";
  }
})();

// Content Security Policy. Shipped as Report-Only first so it can't break
// Razorpay checkout or embeds; switch the header name to enforce once the
// browser console shows no reports on real traffic (SECURITY.md).
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isProd ? "" : " 'unsafe-eval'"} https://checkout.razorpay.com`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: ${supabase} https:`,
  `media-src 'self' blob: ${supabase} https:`,
  "font-src 'self' data:",
  `connect-src 'self' ${supabase} ${s3} https://*.razorpay.com`,
  // 'self': the landing page shows the template samples (/demo/*) live in iframes.
  "frame-src 'self' https://*.razorpay.com https://www.youtube-nocookie.com https://player.vimeo.com",
  "form-action 'self' https://*.razorpay.com",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'self'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy-Report-Only", value: csp },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(self \"https://checkout.razorpay.com\" \"https://api.razorpay.com\")" },
  ...(isProd ? [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" }] : []),
];

const nextConfig: NextConfig = {
  // backend/ lives outside this folder; let the bundler and file tracing see it.
  turbopack: { root: repoRoot },
  outputFileTracingRoot: repoRoot,
  poweredByHeader: false,
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // Client links and downloads must never leak via Referer.
      { source: "/c/:path*", headers: [{ key: "Referrer-Policy", value: "no-referrer" }, { key: "X-Robots-Tag", value: "noindex, nofollow" }] },
      { source: "/o/:path*", headers: [{ key: "Referrer-Policy", value: "no-referrer" }, { key: "X-Robots-Tag", value: "noindex, nofollow" }] },
    ];
  },
};

export default nextConfig;

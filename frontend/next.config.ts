import type { NextConfig } from "next";
import path from "node:path";

// The repo-root .env.local is loaded by scripts/next.mjs and scripts/dev.mjs
// before Next starts (Next only looks for env files inside this folder).
const repoRoot = path.join(__dirname, "..");

const nextConfig: NextConfig = {
  // backend/ lives outside this folder; let the bundler and file tracing see it.
  turbopack: { root: repoRoot },
  outputFileTracingRoot: repoRoot,
  poweredByHeader: false,
};

export default nextConfig;

"use client";

import { ErrorPanel } from "@/components/error-panel";
import "./globals.css";

/**
 * Last-resort boundary: replaces the root layout when the layout itself
 * fails, so it brings its own document and stylesheet. Reports like the
 * other boundaries do.
 */
export default function GlobalError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <html lang="en">
      <body className="min-h-screen">
        <title>Something went wrong · Dailie</title>
        <ErrorPanel error={error} retry={retry} boundary="global" />
      </body>
    </html>
  );
}

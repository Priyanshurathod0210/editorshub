import { defineConfig } from "vitest/config";
import { resolve } from "node:path";

export default defineConfig({
  test: { environment: "node", testTimeout: 60_000, hookTimeout: 60_000 },
  resolve: {
    alias: {
      "@backend": resolve(import.meta.dirname, "backend/src"),
      "@": resolve(import.meta.dirname, "frontend"),
      "server-only": resolve(import.meta.dirname, "tests/server-only-stub.ts"),
    },
  },
});

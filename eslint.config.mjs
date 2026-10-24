import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    settings: { next: { rootDir: "frontend/" } },
    rules: {
      // Server actions take (prevState, formData); unused prevState is named _.
      "@typescript-eslint/no-unused-vars": ["warn", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "frontend/.next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Priyanshu's own template sources, kept as he made them; the app's versions live in frontend/templates.
    "templates/**",
  ]),
]);

export default eslintConfig;

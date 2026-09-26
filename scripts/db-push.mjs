// `npm run db:push`: apply backend/supabase/migrations to the database in
// DATABASE_URL (read from .env.local). Pass --dry-run to only list pending ones.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";

const env = Object.fromEntries(
  readFileSync(".env.local", "utf8")
    .split(/\r?\n/)
    .filter((l) => /^[A-Z0-9_]+=/.test(l))
    .map((l) => {
      const i = l.indexOf("=");
      return [l.slice(0, i), l.slice(i + 1).replace(/^"(.*)"$/, "$1")];
    }),
);
if (!env.DATABASE_URL || env.DATABASE_URL.includes("[YOUR-PASSWORD]")) {
  console.error("Set DATABASE_URL (with the password) in .env.local first.");
  process.exit(1);
}
const extra = process.argv.slice(2);
const r = spawnSync("npx", ["--yes", "supabase@latest", "db", "push", "--workdir", "backend", "--db-url", env.DATABASE_URL, ...extra], {
  stdio: "inherit",
  shell: process.platform === "win32",
});
process.exit(r.status ?? 1);

// Loads the repo-root .env.local (and .env) into process.env without
// overriding variables already set. One env file serves the web app, the
// worker and the scripts; Next.js itself only looks inside frontend/.
import { existsSync, readFileSync } from "node:fs";

export function loadRootEnv(files = [".env.local", ".env"]) {
  for (const f of files) {
    if (!existsSync(f)) continue;
    for (const line of readFileSync(f, "utf8").split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
      if (!m || line.trimStart().startsWith("#")) continue;
      let v = m[2];
      if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
      if (process.env[m[1]] === undefined) process.env[m[1]] = v;
    }
  }
}

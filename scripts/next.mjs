// `npm run build` / `npm start` / `npm run dev:web`: run Next.js on frontend/
// with the repo-root env file loaded first.
import { spawn } from "node:child_process";
import { loadRootEnv } from "./load-env.mjs";

loadRootEnv();
const [cmd = "dev", ...rest] = process.argv.slice(2);
const p = spawn("npx", ["next", cmd, "frontend", ...rest], { stdio: "inherit", env: process.env, shell: process.platform === "win32" });
p.on("exit", (code) => process.exit(code ?? 0));

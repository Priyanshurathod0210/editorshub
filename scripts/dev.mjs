// `npm run dev`: the web app (http://localhost:3000) and the background worker
// (watermark renders, retainer queue) side by side, with prefixed logs.
// Web only: `npm run dev:web`. Worker only: `npm run worker`.
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { loadRootEnv } from "./load-env.mjs";

loadRootEnv();

const win = process.platform === "win32";
const procs = [];

function start(name, color, cmd, args) {
  const p = spawn(cmd, args, { shell: win, env: process.env, stdio: ["inherit", "pipe", "pipe"] });
  const tag = `\x1b[${color}m[${name}]\x1b[0m `;
  const pipe = (stream, out) => {
    let buf = "";
    stream.on("data", (d) => {
      buf += d.toString();
      const lines = buf.split(/\r?\n/);
      buf = lines.pop();
      for (const l of lines) out.write(tag + l + "\n");
    });
  };
  pipe(p.stdout, process.stdout);
  pipe(p.stderr, process.stderr);
  p.on("exit", (code) => {
    process.stdout.write(`${tag}exited (${code})\n`);
    if (name === "web") shutdown();
  });
  procs.push(p);
}

function shutdown() {
  for (const p of procs) if (!p.killed) p.kill();
  setTimeout(() => process.exit(0), 300);
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

start("web", "36", "npx", ["next", "dev", "frontend"]);
if (existsSync(".env.local") || process.env.SUPABASE_SERVICE_ROLE_KEY) {
  start("worker", "35", "npx", ["tsx", "--conditions=react-server", "--env-file-if-exists=.env.local", "backend/worker/worker.ts"]);
} else {
  console.warn("[dev] no .env.local found: starting the web app only (copy .env.example to .env.local)");
}

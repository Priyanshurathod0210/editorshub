// Priyanshu's rule: no em dashes anywhere in the project (copy, code, docs).
// Lists every tracked or new, non-ignored text file that contains one and
// exits 1 if any do. frontend/AGENTS.md is skipped: `next dev` rewrites it
// with its own text, so restore it with `git checkout frontend/AGENTS.md`.
//
//   node scripts/check-dashes.mjs
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const DASH = String.fromCharCode(0x2014);
const files = execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard"], { encoding: "utf8" })
  .split("\0")
  .filter((f) => f && f !== "frontend/AGENTS.md");

let hits = 0;
for (const file of files) {
  let text;
  try {
    const buf = readFileSync(file);
    if (buf.includes(0)) continue; // binary
    text = buf.toString("utf8");
  } catch {
    continue; // deleted in the working tree
  }
  if (!text.includes(DASH)) continue;
  text.split("\n").forEach((line, i) => {
    if (line.includes(DASH)) {
      hits++;
      console.log(`${file}:${i + 1}: ${line.trim().slice(0, 120)}`);
    }
  });
}
console.log(hits ? `\n${hits} em dash${hits === 1 ? "" : "es"} found.` : "No em dashes.");
process.exitCode = hits ? 1 : 0;

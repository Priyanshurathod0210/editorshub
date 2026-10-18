// Stills for the landing page's template carousel (public/templates/<key>.webp).
// Phones and the cards beside the centre show these instead of a live sample.
// Re-run after changing a template's hero, with the app running:
//
//   node scripts/template-posters.mjs [http://localhost:3000] [--keys timecode,broadcast]
//
// Needs Chrome (CHROME_PATH, else the default Windows install) and Python 3
// with Pillow for the WebP conversion.
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright-core";

const args = process.argv.slice(2);
const base = args.find((a) => a.startsWith("http")) ?? "http://localhost:3000";
const ki = args.indexOf("--keys");
const keys = ki >= 0 ? args[ki + 1].split(",") : ["timecode", "contact-sheet", "broadcast", "keyframe"];
const out = join(import.meta.dirname, "..", "frontend", "public", "templates");
const tmp = mkdtempSync(join(tmpdir(), "posters-"));

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || "C:/Program Files/Google/Chrome/Application/chrome.exe" });
for (const key of keys) {
  // Reduced motion: the settled first frame, not a moment mid-animation.
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
  await page.goto(`${base}/demo/${key}?embed=1`, { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(2500);
  // Hide the dev server's badge when the stills are taken from `npm run dev`.
  await page.addStyleTag({ content: "nextjs-portal { display: none !important; }" });
  const png = join(tmp, `${key}.png`);
  await page.screenshot({ path: png });
  await page.close();
  execFileSync("python3", ["-c", "import sys; from PIL import Image; Image.open(sys.argv[1]).convert('RGB').save(sys.argv[2], 'WEBP', quality=78, method=6)", png, join(out, `${key}.webp`)]);
  console.log(`${key}.webp`);
}
await browser.close();
rmSync(tmp, { recursive: true, force: true });

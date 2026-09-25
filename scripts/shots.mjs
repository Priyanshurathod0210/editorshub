// Dev helper for visual review: drives a local headless Chrome over the
// DevTools protocol (no extra npm dependency) and saves one screenshot per
// viewport while scrolling down the page, so scroll-linked motion is captured.
//
//   node scripts/shots.mjs <url> <outDir> [--w 1440] [--h 900] [--max 8] [--wait 900]
//
// Set CHROME_PATH if Chrome isn't in the default Windows location.
import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const [url, outDir, ...rest] = process.argv.slice(2);
if (!url || !outDir) {
  console.error("usage: node scripts/shots.mjs <url> <outDir> [--w 1440] [--h 900] [--max 8] [--wait 900]");
  process.exit(1);
}
const opt = (k, d) => {
  const i = rest.indexOf(`--${k}`);
  return i >= 0 ? Number(rest[i + 1]) : d;
};
const W = opt("w", 1440), H = opt("h", 900), MAX = opt("max", 8), WAIT = opt("wait", 900);
const CHROME = process.env.CHROME_PATH || "C:/Program Files/Google/Chrome/Application/chrome.exe";
const PORT = 9300 + Math.floor(Math.random() * 500);
const profile = mkdtempSync(join(tmpdir(), "shots-"));
mkdirSync(outDir, { recursive: true });

const chrome = spawn(CHROME, [
  "--headless=new", `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`,
  "--no-first-run", "--no-default-browser-check", "--hide-scrollbars", "--disable-gpu",
  `--window-size=${W},${H}`, "about:blank",
], { stdio: "ignore" });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function json(path, method = "GET") {
  for (let i = 0; i < 50; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${PORT}${path}`, { method });
      if (r.ok) return r.json();
    } catch {}
    await sleep(200);
  }
  throw new Error("Chrome didn't start");
}

let ws, seq = 0;
const pending = new Map();
const listeners = [];
function send(method, params = {}) {
  const id = ++seq;
  ws.send(JSON.stringify({ id, method, params }));
  return new Promise((resolve, reject) => pending.set(id, { resolve, reject }));
}
function once(event) {
  return new Promise((resolve) => listeners.push({ event, resolve }));
}

try {
  await json("/json/version");
  const target = await json(`/json/new?about:blank`, "PUT");
  ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener("open", r, { once: true }));
  ws.addEventListener("message", (m) => {
    const msg = JSON.parse(m.data);
    if (msg.id && pending.has(msg.id)) {
      const p = pending.get(msg.id);
      pending.delete(msg.id);
      msg.error ? p.reject(new Error(msg.error.message)) : p.resolve(msg.result);
    } else if (msg.method) {
      for (let i = listeners.length - 1; i >= 0; i--) {
        if (listeners[i].event === msg.method) {
          listeners[i].resolve(msg.params);
          listeners.splice(i, 1);
        }
      }
    }
  });
  await send("Page.enable");
  await send("Runtime.enable");
  await send("Emulation.setDeviceMetricsOverride", { width: W, height: H, deviceScaleFactor: 1, mobile: W < 700 });
  const loaded = once("Page.loadEventFired");
  await send("Page.navigate", { url });
  await loaded;
  await sleep(2500);

  const errors = await send("Runtime.evaluate", { expression: "window.__errs ? window.__errs.length : 0", returnByValue: true });
  void errors;
  const { result } = await send("Runtime.evaluate", { expression: "document.documentElement.scrollHeight", returnByValue: true });
  const total = result.value;
  const stops = [];
  for (let y = 0; y < total && stops.length < MAX; y += H) stops.push(y);
  for (const [i, y] of stops.entries()) {
    await send("Runtime.evaluate", { expression: `window.scrollTo(0, ${y})` });
    await sleep(WAIT);
    const shot = await send("Page.captureScreenshot", { format: "png" });
    const file = join(outDir, `${String(i).padStart(2, "0")}.png`);
    writeFileSync(file, Buffer.from(shot.data, "base64"));
    console.log(`${file}  (y=${y} of ${total})`);
  }
  ws.close();
} catch (e) {
  console.error(e);
  process.exitCode = 1;
} finally {
  chrome.kill();
  await sleep(300);
  try { rmSync(profile, { recursive: true, force: true }); } catch {}
}

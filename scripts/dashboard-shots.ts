/**
 * Visual QA of the signed-in dashboard: signs in as the demo editor in Node
 * (no password typed into a browser), hands the session cookies to headless
 * Chrome, and screenshots every dashboard screen.
 *
 *   npm run dev && npm run seed:demo
 *   npx tsx --env-file=.env.local scripts/dashboard-shots.ts ./shots
 */
import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright-core";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";

const out = process.argv[2] ?? "shots";
mkdirSync(out, { recursive: true });
const info = JSON.parse(readFileSync("demo-account.local.json", "utf8"));
const APP = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

async function sessionCookies() {
  const jar = new Map<string, string>();
  const supa = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: { getAll: () => [...jar].map(([name, value]) => ({ name, value })), setAll: (c) => c.forEach(({ name, value }) => jar.set(name, value)) },
  });
  const { error } = await supa.auth.signInWithPassword({ email: info.email, password: info.password });
  if (error) throw error;
  const host = new URL(APP).hostname;
  return [...jar].map(([name, value]) => ({ name, value, domain: host, path: "/", httpOnly: false, secure: false, sameSite: "Lax" as const }));
}

async function main() {
  const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
  const { data: editor } = await admin.from("editors").select("id").eq("slug", "relay-demo").single();
  const { data: client } = await admin.from("clients").select("id").eq("editor_id", editor!.id).limit(1).single();
  const { data: eng } = await admin.from("engagements").select("id").eq("editor_id", editor!.id).eq("billing_type", "retainer").limit(1).single();
  const { data: del } = await admin.from("deliverables").select("id").eq("editor_id", editor!.id).eq("status", "approved").limit(1).single();
  const { data: inv } = await admin.from("invoices").select("id").eq("editor_id", editor!.id).limit(1).single();

  const pages: [string, string][] = [
    ["overview", "/dashboard"],
    ["clients", "/dashboard/clients"],
    ["client", `/dashboard/clients/${client!.id}`],
    ["retainer", `/dashboard/engagements/${eng!.id}`],
    ["deliverable", `/dashboard/deliverables/${del!.id}`],
    ["invoices", "/dashboard/invoices"],
    ["invoice", `/dashboard/invoices/${inv!.id}`],
    ["site", "/dashboard/site"],
    ["work", "/dashboard/work"],
    ["shop", "/dashboard/shop"],
    ["messages", "/dashboard/messages"],
    ["settings", "/dashboard/settings"],
  ];

  const browser = await chromium.launch({ channel: "chrome", headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await context.addCookies(await sessionCookies());
  const page = await context.newPage();
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  for (const [name, path] of pages) {
    const res = await page.goto(`${APP}${path}`, { waitUntil: "networkidle" });
    const text = await page.locator("body").innerText();
    const bad = !res || res.status() >= 400 || /Application error|Unhandled Runtime Error/.test(text) || page.url().includes("/login");
    console.log(`${bad ? "FAIL" : "ok  "} ${res?.status()} ${name.padEnd(12)} ${page.url().replace(APP, "")}`);
    await page.screenshot({ path: join(out, `${name}.png`), fullPage: true });
  }
  if (errors.length) console.log("page errors:\n" + errors.join("\n"));
  await browser.close();
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});

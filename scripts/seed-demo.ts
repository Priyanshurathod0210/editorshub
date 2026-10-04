/**
 * Seeds (or resets) a persistent DEMO studio on the configured Supabase
 * project so the dashboard, client portal and editor site have realistic
 * data to click through. Everything is clearly sample content.
 *
 *   npm run dev            # terminal 1 (only needed for the printed URLs)
 *   npm run seed:demo      # terminal 2
 *
 * Credentials for the demo editor are written to demo-account.local.json
 * (gitignored). Running it again deletes the previous demo tenant first.
 */
import { spawn } from "node:child_process";
import { randomUUID, randomBytes } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createClient } from "@supabase/supabase-js";
import { run } from "../backend/src/delivery/watermark";
import { createPortalLink } from "../backend/src/delivery/portal";
import { DEMO_PROJECTS } from "../frontend/templates/demo-data";

const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const APP = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
const ROOT = process.env.NEXT_PUBLIC_ROOT_DOMAIN ?? "localhost:3000";
const EMAIL = "demo+relay@example.com";
const SLUG = "relay-demo"; // kept from the old name so the existing demo studio and its login keep working

const admin = createClient(URL_, SERVICE, { auth: { persistSession: false } });

async function must<T>(p: PromiseLike<{ data: T; error: { message: string } | null }>, what: string): Promise<NonNullable<T>> {
  const { data, error } = await p;
  if (error) throw new Error(`${what}: ${error.message}`);
  if (data === null || data === undefined) throw new Error(`${what}: no data`);
  return data as NonNullable<T>;
}

async function removeTenantFiles(editorId: string) {
  for (const bucket of ["masters", "previews", "public-assets", "shop-files"]) {
    const walk = async (prefix: string): Promise<string[]> => {
      const { data } = await admin.storage.from(bucket).list(prefix, { limit: 1000 });
      const out: string[] = [];
      for (const f of data ?? []) {
        const p = `${prefix}/${f.name}`;
        if (f.id) out.push(p);
        else out.push(...(await walk(p)));
      }
      return out;
    };
    const paths = await walk(editorId);
    for (let i = 0; i < paths.length; i += 100) await admin.storage.from(bucket).remove(paths.slice(i, i + 100));
  }
}

async function resetExisting() {
  for (let page = 1; page < 20; page++) {
    const { data } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    const hit = data?.users.find((u) => u.email === EMAIL);
    if (hit) {
      const { data: ed } = await admin.from("editors").select("id").eq("owner_id", hit.id).maybeSingle();
      if (ed) await removeTenantFiles(ed.id);
      await admin.auth.admin.deleteUser(hit.id);
      console.log("removed previous demo tenant");
      return;
    }
    if (!data || data.users.length < 200) return;
  }
}

function dataUriToBuffer(uri: string) {
  const raw = decodeURIComponent(uri.slice(uri.indexOf(",") + 1));
  return Buffer.from(raw, "utf8");
}

async function main() {
  await resetExisting();
  const password = randomBytes(12).toString("base64url");
  const created = await admin.auth.admin.createUser({ email: EMAIL, password, email_confirm: true, user_metadata: { full_name: "Mira Kapoor (demo)" } });
  if (created.error) throw created.error;
  const uid = created.data.user.id;

  const user = createClient(URL_, ANON, { auth: { persistSession: false } });
  const s = await user.auth.signInWithPassword({ email: EMAIL, password });
  if (s.error) throw s.error;

  // ── Tenant + site ──────────────────────────────────────────────────────────
  const editor = await must(
    user
      .from("editors")
      .insert({
        owner_id: uid,
        slug: SLUG,
        display_name: "Mira Kapoor",
        headline: "Documentary and commercial editor cutting stories that breathe.",
        bio: "Sample profile for the Dailies demo studio. Nine years in edit suites from Mumbai to Lisbon, cutting documentaries, brand films and the occasional music video. Long takes, honest sound, endings that land.",
        location: "Mumbai, IN",
        contact_email: "hello@example.com",
        template_key: "timecode",
        theme: { palette: "ember", display: "serif" },
        character_key: "clapper",
        content: {
          services: [
            { title: "Documentary", body: "From 40 hours of rushes to a story with a spine." },
            { title: "Commercial", body: "15s, 30s, 60s and every cutdown in between." },
            { title: "Music video", body: "Rhythm first, then everything else." },
          ],
          process: [
            { title: "Brief", body: "References, runtime, deadline, done in one call." },
            { title: "First cut", body: "A watermarked preview with frame-accurate notes." },
            { title: "Revisions", body: "Every note, addressed and tracked." },
            { title: "Delivery", body: "Masters unlock the moment you're settled." },
          ],
          stats: [
            { value: "120+", label: "films delivered" },
            { value: "9", label: "years in the chair" },
            { value: "48h", label: "average first cut" },
          ],
          socials: [{ label: "Instagram", url: "https://instagram.com" }],
          tools: ["Premiere Pro", "DaVinci Resolve", "After Effects"],
          availability: "Booking November",
        },
      })
      .select("*")
      .single(),
    "editor",
  );
  await user.from("editors").update({ published: true, shop_enabled: false }).eq("id", editor.id);
  await admin
    .from("editor_subscriptions")
    .update({ plan_key: "pro", status: "active", trial_ends_at: null, current_period_end: new Date(Date.now() + 30 * 86400000).toISOString() })
    .eq("editor_id", editor.id);

  // Portfolio: upload the procedural stills as real files in public-assets.
  for (const [i, p] of DEMO_PROJECTS.entries()) {
    const path = `${editor.id}/thumbnail/${randomUUID()}.svg`;
    const up = await admin.storage.from("public-assets").upload(path, dataUriToBuffer(p.thumbnail_url!), { contentType: "image/svg+xml" });
    if (up.error) throw up.error;
    const thumb = admin.storage.from("public-assets").getPublicUrl(path).data.publicUrl;
    await must(
      user
        .from("portfolio_projects")
        .insert({ editor_id: editor.id, title: p.title, client_name: p.client_name, category: p.category, year: p.year, role: p.role, description: p.description, thumbnail_url: thumb, aspect: p.aspect, featured: p.featured, sort_order: i })
        .select("id")
        .single(),
      "project",
    );
  }
  await user.from("testimonials").insert([
    { editor_id: editor.id, quote: "The review link alone saved us a week of back-and-forth. Notes on the exact frame, fixed by morning.", author: "Sample Producer", role: "Sample Studio", sort_order: 0 },
    { editor_id: editor.id, quote: "Found the story in footage we'd given up on.", author: "Sample Director", sort_order: 1 },
  ]);

  // ── Clients + the three billing types ─────────────────────────────────────
  const mkClient = (name: string, company: string) => must(user.from("clients").insert({ editor_id: editor.id, name, company, email: `${name.split(" ")[0].toLowerCase()}@example.com` }).select("id").single(), name);
  const riya = await mkClient("Riya Sharma", "Northwind Studio (sample)");
  const kabir = await mkClient("Kabir Mehta", "Kite & Co (sample)");
  const ana = await mkClient("Ana Souza", "Sample Label");
  const eng = (client: { id: string }, title: string, billing: string, extra: Record<string, unknown> = {}) =>
    must(user.from("engagements").insert({ editor_id: editor.id, client_id: client.id, title, billing_type: billing, ...extra }).select("id").single(), title);
  const launch = await eng(riya, "Launch film", "one_time");
  const monthly = await eng(kabir, "Monthly social cuts", "retainer", { retainer_amount_paise: 2500000, slots_per_cycle: 8, overage_price_paise: 350000 });
  const tab = await eng(ana, "Tour diaries", "open_tab");
  await admin.from("engagements").update({ consent_accepted_at: new Date().toISOString(), consent_version: "open-tab-v1" }).eq("id", tab.id);

  const del = (g: { id: string }, client: { id: string }, title: string, price: number, description?: string) =>
    must(user.from("deliverables").insert({ editor_id: editor.id, engagement_id: g.id, client_id: client.id, title, price_paise: price, description }).select("*").single(), title);
  const film = await del(launch, riya, "Launch film, 60s", 4500000, "Director's cut with the new VO. Music is temp until licensing clears.");
  const reelA = await del(monthly, kabir, "Reel: behind the scenes", 0);
  const reelB = await del(monthly, kabir, "Reel: product teaser", 0);
  const diary1 = await del(tab, ana, "Tour diary #1: Pune", 800000);
  const diary2 = await del(tab, ana, "Tour diary #2: Goa", 800000);
  const diary3 = await del(tab, ana, "Tour diary #3: Bengaluru", 800000);

  // ── Masters: short gradient films rendered locally, uploaded like the app does ──
  const work = mkdtempSync(join(tmpdir(), "relay-demo-"));
  const palettes = [
    ["0x1d2b34", "0xc78a4a"],
    ["0x0e0d1a", "0xff7a59"],
    ["0x101a14", "0x7fd4a6"],
    ["0x2a2522", "0xe9dcc5"],
    ["0x2b1b0e", "0xffb35a"],
    ["0x101624", "0x9cc3ff"],
  ];
  const versions: Record<string, string> = {};
  for (const [i, d] of [film, reelA, reelB, diary1, diary2, diary3].entries()) {
    const out = join(work, `m${i}.mp4`);
    const [c0, c1] = palettes[i % palettes.length];
    await run([
      "-hide_banner", "-y",
      "-f", "lavfi", "-i", `gradients=s=1920x1080:c0=${c0}:c1=${c1}:x0=0:y0=0:x1=1920:y1=1080:speed=0.015:d=12:r=24`,
      "-f", "lavfi", "-i", `sine=frequency=${220 + i * 55}:duration=12`,
      "-c:v", "libx264", "-preset", "veryfast", "-pix_fmt", "yuv420p", "-c:a", "aac", "-shortest", out,
    ]);
    const bytes = readFileSync(out);
    const path = `${editor.id}/${d.id}/${randomUUID()}.mp4`;
    const signed = await must(admin.storage.from("masters").createSignedUploadUrl(path), "sign");
    const up = await admin.storage.from("masters").uploadToSignedUrl(path, signed.token, bytes, { contentType: "video/mp4" });
    if (up.error) throw up.error;
    versions[d.id] = await must(admin.rpc("register_version", { p_deliverable: d.id, p_master_path: path, p_bytes: bytes.length, p_notes: i === 0 ? "Tightened the open, new VO take 3." : null }), "register");
  }
  rmSync(work, { recursive: true, force: true });

  console.log("rendering watermarked previews…");
  const worker = spawn(process.execPath, ["--import", "tsx", "--conditions=react-server", "--env-file=.env.local", "backend/worker/worker.ts"], { stdio: "ignore", env: { ...process.env, WORKER_POLL_MS: "1000" } });
  for (let i = 0; i < 150; i++) {
    await new Promise((r) => setTimeout(r, 2000));
    const vs = await must(admin.from("deliverable_versions").select("processing").in("id", Object.values(versions)), "versions");
    if (vs.every((v) => v.processing === "ready")) break;
  }
  worker.kill();

  // ── Review activity ────────────────────────────────────────────────────────
  await admin.from("comments").insert([
    { editor_id: editor.id, deliverable_id: film.id, version_id: versions[film.id], author_type: "client", author_name: "Riya Sharma", timestamp_seconds: 2.4, body: "Hold the wide a beat longer before the cut." },
    { editor_id: editor.id, deliverable_id: film.id, version_id: versions[film.id], author_type: "client", author_name: "Riya Sharma", timestamp_seconds: 6.1, body: "Can the logo sting land on the downbeat?" },
    { editor_id: editor.id, deliverable_id: film.id, version_id: versions[film.id], author_type: "editor", author_name: "Mira Kapoor", timestamp_seconds: 6.1, body: "Yes, moving it 4 frames earlier in v2." },
  ]);
  // One-time: approved, invoice waiting for payment (use it for a test checkout).
  const ap = (await must(admin.rpc("approve_deliverable", { p_deliverable: film.id, p_version: versions[film.id], p_actor: "client:demo" }), "approve film")) as { invoice_id: string };
  // Retainer: a paid month with one delivered reel.
  await must(admin.rpc("open_retainer_cycle", { p_engagement: monthly.id, p_start: new Date(Date.now() - 5 * 86400000).toISOString(), p_end: new Date(Date.now() + 25 * 86400000).toISOString(), p_payment_ref: `offline:${randomUUID()}`, p_amount_paise: 2500000, p_invoice: null }), "cycle");
  await must(admin.rpc("approve_deliverable", { p_deliverable: reelA.id, p_version: versions[reelA.id], p_actor: "client:demo" }), "approve reel");
  // Open tab: first diary approved and billed-and-paid earlier; the rest in review.
  await must(admin.rpc("approve_deliverable", { p_deliverable: diary1.id, p_version: versions[diary1.id], p_actor: "client:demo" }), "approve diary");
  const batch = await must(admin.rpc("create_invoice", { p_editor: editor.id, p_client: ana.id, p_engagement: tab.id, p_kind: "batch", p_items: [{ deliverable_id: diary1.id, description: diary1.title, amount_paise: diary1.price_paise }], p_notes: null, p_due_days: 7, p_tax_paise: 0 }), "batch");
  await must(admin.rpc("mark_invoice_paid", { p_invoice: batch, p_via: "offline", p_payment_id: null, p_amount_paise: null }), "pay batch");
  await admin.from("contact_messages").insert({ editor_id: editor.id, name: "Sample Enquiry", email: "enquiry@example.com", budget: "₹25k to ₹1L", message: "Hi Mira, we're launching a festival series in December and need 6 short recaps. Are you available?" });

  const links = {
    riya: (await createPortalLink(editor.id, riya.id, 90)).url,
    kabir: (await createPortalLink(editor.id, kabir.id, 90)).url,
    ana: (await createPortalLink(editor.id, ana.id, 90)).url,
  };
  const info = {
    note: "Demo tenant for local testing. Sample content only. Re-run `npm run seed:demo` to reset.",
    login: `${APP}/login`,
    email: EMAIL,
    password,
    site: `http://${SLUG}.${ROOT}`,
    portal: links,
    unpaidInvoice: `${links.riya}/invoices/${ap.invoice_id}`,
  };
  writeFileSync("demo-account.local.json", JSON.stringify(info, null, 2));
  console.log(`demo studio ready: ${info.site}\nlogin details and client links written to demo-account.local.json`);
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});

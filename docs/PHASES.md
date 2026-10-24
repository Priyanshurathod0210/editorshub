# Build log

Dated entries, newest last. Each phase says what was built, decisions made, and bugs found.

## Phase 0: Scaffold (2026-09-26)

- Next.js 16 (App Router, TypeScript, Tailwind v4) at the repo root. Next 16 renames
  `middleware.ts` to `proxy.ts` and makes `params`, `cookies()` and `headers()` async; the
  code follows that.
- Dependencies: `@supabase/supabase-js`, `@supabase/ssr`, `resend`, `zod`, `ffmpeg-static`
  (bundled ffmpeg binary with `drawtext`), and for tests `vitest`, `@electric-sql/pglite`, `tsx`.
- Secrets live only in `.env.local` (gitignored by the `.env*` rule). A random
  `APP_ENCRYPTION_KEY` was generated for encrypting editors' Razorpay secrets.

## Phase 1: Schema, RLS and the unlock rule (2026-09-26)

- `supabase/migrations/0001_core.sql`: every table: editors (tenant), portfolio, clients,
  client access links, engagements, retainer cycles, deliverables, versions, comments,
  processing jobs, invoices, payments, shop, platform plans and subscriptions, audit log.
- `0002_rls.sql`: RLS on every table; `owns_editor()` tenant predicate; column-level
  grants so editors can edit content but cannot write money or status columns.
- `0003_delivery_billing_logic.sql`: the single unlock rule as service-role-only functions:
  `approve_deliverable`, `create_invoice`, `mark_invoice_paid`, `open_retainer_cycle`,
  `drain_retainer_queue`, `cancel_retainer`, `deliverable_download_allowed`, plus the
  watermark job queue functions.
- `0004_storage.sql`: four buckets; no storage policies for anon/authenticated (all access
  through server-minted signed URLs).
- Tests run every migration inside PGlite (in-process Postgres) with a small Supabase stub
  (`tests/db/supabase-stub.sql`). 26 tests cover all three billing types, amount mismatch,
  idempotent replays, soft/hard caps, rollover, dunning, both cancel modes, and tenant
  isolation. All pass.
- Not yet applied to the live Supabase project: waiting on the database password, and on
  Priyanshu's go-ahead to run migrations against it.

## Phase 2: Auth, onboarding, dashboard shell, site + work editors (2026-09-26)

- Supabase Auth (password + magic link), `/auth/callback`, safe `next` redirects.
- `proxy.ts`: host routing for `<slug>.<root>` and custom domains → `/s/<site>`; session refresh;
  optimistic redirect for `/dashboard`, `/admin`, `/onboarding`.
- Onboarding creates the tenant (slug, template, character); a trigger starts a 14-day Pro trial.
- Dashboard shell per DESIGN.md; Site editor (publishing, curated template/palette/type,
  profile, character or photo, sections); Work (projects CRUD + ordering).
- Direct-to-Storage uploads via one-shot signed URLs (`/api/uploads/sign`).

## Phase 3: Clients, projects, deliverables, review player, watermark worker (2026-09-26)

- Clients + engagements (one-time / retainer with policies / open tab), deliverables with a
  price visible from upload, version uploads, editor comments, resolve.
- Client link management: one live link per client, expiry, revoke, re-send by email.
- Review player: notes pinned to the playhead, marker rail, seek-to-note.
- `scripts/worker.ts` + `src/lib/watermark.ts`: bundled ffmpeg, three watermark layers, 720p.
  Verified by rendering a 1080p test pattern and inspecting a frame; covered by a test.
- **Bugs found:** PowerShell `Set-Content -Encoding utf8` wrote a BOM into SQL files (would
  break Postgres): stripped, and later edits use BOM-free writes. The first `drawtext`
  positions put the drifting lines off-frame at the start, offset them.

## Phase 4: Portal, checkout, webhooks, invoices, settings, plan billing, shop, admin (2026-09-26)

- Client portal `/c/<token>`: every project across billing types, open-tab consent, review,
  approve / request changes, invoices with Razorpay Standard Checkout, downloads.
- `/api/pay/order|verify`: server-side proof of payment (see SECURITY.md); dev-only simulator.
- Webhooks for editor accounts and the platform account, idempotent by event id.
- Invoices dashboard (auto + manual invoices, mark paid offline, void, resend, payment log).
- Settings: connect Razorpay (keys verified against the API, encrypted), retainer defaults,
  invoice prefix/GSTIN, platform plan subscribe/cancel.
- Shop: products, Razorpay checkout, emailed download links (7 days / 5 downloads, atomic).
- Platform admin: editors, plan overrides, suspend/restore, watermark queue, payment events.
- **Bugs found:** webhook claims were recorded before processing, so a failed handler would
  have made Razorpay's retry look like a duplicate, the claim is now released on failure.
  `recordPaymentEvent` treated any insert error as a duplicate, now only unique violations.
  A `"use server"` file exported a constant (not allowed), moved to `src/lib/consent.ts`.

## Phase 5: Portfolio templates (2026-09-26)

- Three templates, each its own design system: **Timecode** (canvas timeline hero),
  **Contact Sheet** (film strip + grease pencil + loupe), **Broadcast** (split-flap + SMPTE bars
  + velocity ticker). Hand-rolled motion (`motion-utils.ts`), reduced-motion support, loops pause
  off-screen. Curated palettes × display faces per template.
- Editor sites at `/s/<site>` (subdomains/custom domains rewrite there), project pages, shop,
  owner preview of any template (`/preview/<key>`), public sample gallery (`/demo/<key>`, clearly
  labelled sample content with procedurally drawn stills).
- Visual QA with `scripts/shots.mjs` (headless Chrome over the DevTools protocol).
- **Bugs found:** stills in CSS `url()` broke on unencoded `(`/`'` in data URIs, URLs are now
  quoted with `JSON.stringify`. Grease-pencil strokes scaled with the SVG, switched to
  non-scaling strokes and lengthened dashes to match. Subtitle quotes were black-on-black on
  dark palettes: inverted. Section timecodes collided with clip timecodes, markers now run in
  page order. Continuous rAF loops (canvas, scroll tracking) kept running off-screen and starved
  the renderer: scroll tracking is now event-driven and loops only run while visible.

## Phase 6: Marketing site + docs (2026-09-26)

- `/` per DESIGN.md (sky-wash hero, laptop + phone mockup of the real review desk and client
  view, workflow steps, the three billing types, template gallery, pricing), `/pricing` + FAQ,
  draft `/legal/terms` and `/legal/privacy`.
- CLAUDE.md (with the design bar verbatim), ARCHITECTURE.md, SECURITY.md, DESIGN.md scope +
  template bar section, docs/DECISIONS.md, README, `.env.example`.
- Test suite: 48 tests green; typecheck and lint clean; `next build` succeeds.

### Not yet verified (blocked)

- Migrations have not been run on the live Supabase project (needs the DB password and
  Priyanshu's go-ahead).
- The live end-to-end payment run (Razorpay test checkout, forged signature, expired link,
  retainer webhook) needs the above plus Razorpay test keys. `scripts/e2e.ts` is ready for it.

## Phase 7: Polish while waiting on the live database (2026-09-26)

- Priyanshu sent the database password and asked to leave Razorpay keys for now. The password
  is in `.env.local` only. A `supabase db push --dry-run` connected fine and showed the live
  project is empty with 5 migrations pending; nothing was applied (waiting for his go-ahead).
- Added testimonials management (Work → "What clients said"); the templates already render them.
- Phone-width pass (390px) on every template and the home page: Broadcast's colour bars and
  "Formats" titles moved too far on small screens (bars covered the headline, titles clipped), 
  motion now scales with the viewport and the title slide is off on phones. The home device
  mockup now collapses to the phone alone on small screens, as DESIGN.md specifies.
- `EMAIL_FROM` is now quoted in the env files so the file can also be sourced by a shell.

## Phase 8: Live on Supabase + verified payments (2026-09-26)

- Renamed the product to **Relay** (Priyanshu's call) across code, emails, docs; new mark.
- Razorpay test keys added locally and checked against the API.
- Migrations 0001–0005 applied to the live project with `supabase db push` (Priyanshu said yes).
  Live checks: anon sees only plans; the payment-secrets table and money functions are denied to
  anon; four buckets created with the right visibility. Dry run afterwards: "up to date".
- **Live end-to-end run (`npm run e2e`): 48/48 checks passed** against the real database, storage,
  the worker and Razorpay test mode: tenant isolation, uploads via signed URLs, burned-in 720p
  previews, portal access and noindex, approval → invoice, Razorpay order for the exact total,
  forged signature / other order / non-existent payment all rejected, wrong-amount webhook
  rejected, signed webhook settles, replay is a no-op, unlocked master served via a 60-second
  URL that really expires, open-tab batch unlock, retainer waits then unlocks on
  `subscription.charged`, duplicate charge opens no second month, expired and replaced portal
  links refused. The run deletes everything it created.
- **Real test-mode checkout (`npm run test:checkout`): passed.** Headless Chrome paid a ₹499
  invoice through Razorpay's own checkout (Netbanking → test bank → Success); the server verified
  the signature, fetched the payment (captured, same order, same amount), marked the invoice paid,
  unlocked the video, and the master downloaded.
- `npm run seed:demo` creates a persistent demo studio (sample content only) so the dashboard,
  portal and site have realistic data; its login and client links are written to
  `demo-account.local.json` (gitignored).
- Added a fallback for Supabase email links that land on `/?code=…`.

## Phase 9: frontend/ + backend/ layout (2026-09-26)

- Priyanshu asked for a tidy tree with folders per concern. The repo is now:
  `frontend/` (Next.js app: routes, UI kit, templates, thin server helpers) and `backend/`
  (business logic in `backend/src/{billing,payments,delivery,shop,notifications,security,domain,db,config}`,
  the worker in `backend/worker/`, SQL in `backend/supabase/migrations/`). History is kept (git mv).
- `npm run dev` now starts the site and the worker together; `dev:web`, `worker`, `build`,
  `start` and `db:push` all read the single repo-root `.env.local`.
- **Bug found:** Next only reads env files from its own folder, so the first run after the move
  had no Supabase keys (500s). Fixed by loading the root env in the npm runners
  (`scripts/load-env.mjs`) before Next starts.
- After the move: 48 unit/SQL tests, both typechecks, lint and `next build` pass; the live e2e
  passed 48/48 again; migrations dry run reports "up to date".
- Removed the unused create-next-app SVGs.

## Phase 10: Hardening for real use (2026-09-26)

- **Per-plan storage limits** enforced when signing any upload (masters + shop files + assets);
  usage bar in Settings → Plan (`backend/src/billing/storage-quota.ts`).
- **Resumable uploads** for masters and shop files: TUS to Supabase Storage with signed tokens
  (verified live with a chunked 7 MB probe), 6 MB chunks, retries with backoff, offset recovery,
  and resume after a reload; progress bar on version upload.
- **Your data**: download everything as JSON (`/api/account/export`) and delete the account
  (cancels plan, removes every stored file, cascades the tenant), in Settings.
- **Security headers** on every response; CSP report-only; no-referrer + noindex on client and
  shop links. **Custom domains** need a DNS TXT proof before they attach.
- **CI** (`.github/workflows/ci.yml`): lint, typecheck, tests, build on every push.
- Visual QA of all 12 dashboard screens as the demo editor (`scripts/dashboard-shots.ts`,
  session injected from Node): all 200, no page errors. Retainer policies now show the resolved
  values instead of "editor default".
- Note: Supabase's project-wide file-size limit (50 MB on the free plan) still caps uploads;
  raise it in Supabase → Storage settings before real masters.
- 52 tests green; both typechecks and lint clean.

## Phase 11: Email code sign-in (2026-09-27)

- Priyanshu asked to replace magic links with 6-digit email codes (Supabase Auth, sent through
  his Resend SMTP). Sign-in: "Email me a code" → `/login/verify`; sign-up now lands on
  `/signup/verify` to confirm with the code (no link). Password sign-in stays.
- Six-box code input with paste, autofill (`one-time-code`) and auto-submit.
- Rate limits: 3 codes per address and 5 per IP per 10 minutes; 8 wrong tries per address.
  The same answer is given whether or not an email has an account.
- Branded email templates in `docs/email-templates/` (sign-in and confirm signup).
- Checked live without sending email (admin-generated code): 6 digits, wrong code rejected,
  right code signs in, code works only once.

## Phase 12: UI flow test, error screens, note emails (2026-09-27)

- **Browser test of the real UI (`npm run test:ui`)**, headless Chrome against the running app
  and live Supabase: editor creates a client → adds a priced video → uploads the master in the
  browser (resumable) → worker renders the preview → client opens the link, leaves a timed note,
  approves → invoice issued, download still locked → editor sees the note, marks the invoice
  paid → client downloads the exact master; no browser errors. Passes twice in a row; cleans up.
- **Bug found by it:** upload size limits for masters and shop files were written as `50 << 30`
  and `2 << 30`, which overflow 32-bit integers to a negative number, so **every master and shop
  file upload was rejected** as "too large". Fixed to `50 * 1024 ** 3` / `2 * 1024 ** 3`.
- Error pages (app, dashboard, portal), a branded 404, and loading skeletons.
- Batched note emails: the editor hears about new client notes, and the client about editor
  replies, at most once per video per 15 minutes.

## Phase 13: Sundown: landing page, dashboard and brand (2026-10-04)

- Priyanshu: the site and dashboard were "way too basic" next to the templates; make them as
  interactive and beautiful. He chose logo 1 (Sundown) for the platform and logo 4 (Record dot)
  for the hero and wordmarks. Built entirely in a cloud session.
- **Brand**: `SundownMark`, `RecordWordmark` and the nav lockup; favicon (16/32/48 ICO), SVG icon
  that adapts to dark tabs, Apple icon, install manifest with 192/512 icons.
- **Platform system "Sundown"** (DESIGN.md, D-02 updated): new tokens, Instrument Sans/Serif,
  hairline tables, sweep buttons. Every platform screen re-themes from `globals.css`.
- **Landing page** rebuilt: canvas sunset hero, pinned delivery-loop story, watermark wipe,
  scroll-driven billing tracks, template film strip with the live samples (`/demo/*?embed=1`;
  CSP `frame-src` now allows `'self'`), rate card, closing sunrise. Pricing page and auth screens
  restyled to match.
- **Dashboard**: night sidebar with grouped, numbered nav, spring playhead, unread/needs-you
  badges, trial bar; sticky top bar with time-of-day timecode and scroll progress; screen
  entrance; overview with time-of-day greeting and sun dial, count-up stat strip, change-request
  queue and activity timeline; shared PageHeader/EmptyState restyled.
- Verified: typecheck, lint, 52 tests and production build pass. Visual review in headless Chrome
  at 1440×900 and 390×844. Live Supabase isn't reachable from the cloud sandbox, so dashboard
  screens were rendered against a local stand-in serving sample rows (not committed).

## Phase 14: Night (2026-10-05)

- Priyanshu: the dashboard looked "vibe coded"; he asked for real scroll mechanics, a cursor- and
  scroll-interactive landing page that is beautiful but minimal, a minimal and professional
  dashboard in the same vibe, liquid glass wherever possible and icons with real-time depth.
  Quality bar: Linear, Vercel, Frame.io. Built in cloud sessions; docs/HANDOFF-night.md carried
  the work across threads.
- **Built, PR #7**: the Night system (DESIGN.md "Night": near-black, white type, the record red
  as the only accent; Mona Sans expanded, Inter, JetBrains Mono), the motion engine (one shared
  ticker, springs, scroll scenes, the page light), liquid glass (`lib/glass`), depth icons, the
  new landing page, the dashboard shell (glass sidebar, top bar, Ctrl K palette, phone tab bar)
  and the overview.
- **Built, PR #9**: clients, a client, new client in two steps, projects (one-time, retainer,
  open tab) and the editor's review screen. Shared: `.check`, `.switch`, form results as notes,
  `Monogram`, `Disclose`, rows that are links (`dash-rows`), a main column with a rail.
- **Built, PR #10**: invoices (figures, rows with due state, the invoice as a document that
  prints black on white), inbox, shop; the site editor (template tiles that sketch each
  template in the chosen palette, DNS records with copy), work, settings (plan and storage
  meters); sign in, sign up, the code screen and onboarding on a split screen with the Sundown
  mark drawn as a sunset over water that follows the cursor's light; calm 404 and error pages;
  the client portal (editor-branded glass bar, what to review and pay first, poster frames, a
  real review player); platform admin; glass bars over sample and preview sites; icons and
  manifest in the Night ground.
- **Decided**: D-22 (type), D-23 (liquid glass), D-24 (glass paints nothing outside itself),
  D-25 (`muted` raised to AA, `faint` for display emphasis), D-26 (poster frames on the portal).
- **Bugs**:
  - Chromium shifts `backdrop-filter: url()` by the element's ink overflow, so an outer shadow
    moved the refraction and left an unfiltered band. Fixed by casting shadows from siblings,
    with a development warning in `lib/glass/overflow.ts`.
  - An ancestor with opacity or a filter becomes the backdrop root; the marketing nav's fade
    moved onto the glass itself.
  - Under reduced motion the global 1ms transition rule animated every glass pane's switch to
    `.is-liquid`, so its outer shadow painted outside the box for a frame (the dev check caught
    it on the dashboard top bar). Glass now declares `transition-property: none`.
  - Single-column form grids sized their implicit track to the longest unbreakable value (a
    webhook URL), widening phone pages. Form grids now pin `grid-cols-1` (`minmax(0, 1fr)`).
  - The root error and not-found boundaries imported the auth stylesheet, so Next preloaded it
    on every page; their few styles now live in `globals.css`.
  - Group stylesheets are unlayered, so they beat Tailwind utilities: `print:hidden` lost to a
    rail's `display: grid`. Print rules in the group stylesheets hide it explicitly.
- **Verified**: typecheck, lint, 81 tests and the production build pass; `git diff main --
  backend/` and `-- '*actions.ts'` are empty. Every screen checked in headless Chromium at
  1440×900 and 390×844 against a local stand-in for Supabase with sample rows (not committed),
  plus print emulation of dashboard and portal invoices, reduced motion, a keyboard walk of the
  review screen, and a console sweep (no errors, no `[glass]` warnings). The editor site and the
  three demos were diffed pixel by pixel against `main` and are unchanged (Broadcast differs from
  itself between loads by about the same amount). Screenshots: `docs/screenshots/2026-10-05-night/`.
  Not checked here: Firefox and Safari (not installed in the cloud container), real data, and
  Razorpay test checkout; those are steps 4 and 8 of the handoff, on Priyanshu's machine.

## Phase 15: Dailie, the ASCII sign-in, and the desk (client screens) (2026-10-08)

Priyanshu reviewed the screens another session built from the handoff (PRs #9 and #10) and did not
like them, asked for something in ASCII instead of the Sundown sun on sign-in, renamed the product
to Dailie (he bought dailie.si), and asked for the screens to be rebuilt one group at a time,
starting with clients.

- **Built**:
  - The rename: Dailies to Dailie across the app, emails, docs and package name (D-27). The
    custom-domain proof is now `_dailie` / `dailie-verify=`, and the old record is still accepted.
  - Sign-in, sign-up and the code screens: a cine lens drawn in characters on a canvas
    (`lib/ascii/lens.ts`, unit-tested; `app/(auth)/aperture.tsx`). The iris opens as the cursor
    comes near (f/1.4 to f/16 in the viewfinder corner), the glass and focus ring are lit from the
    page light, and it runs at 30 fps only while on screen, with one still frame under reduced
    motion.
  - The desk (`app/dashboard/desk.css`, `components/desk/*`): the layout for dashboard work. No
    cards around content; ledgers (real tables) with mono caption heads that stick under the top
    bar; a cue of light behind the rows that follows the pointer on a spring, with j and k moving
    focus down and up; state as a word and a dot, red only for "needs you"; a strip of ticks per
    client or project, one per cut, coloured by state; detail pages as a sheet with a sticky label
    column; fields that read as text until touched, with a glass save bar that rises when there are
    changes (Cmd/Ctrl+S saves); in-place two-step confirmation instead of `window.confirm`; ASCII
    drawings for empty screens. The page title hands over to the top bar as it scrolls away, and the
    bar's glass frosts a little as it arrives.
  - Clients list, a client, and new client rebuilt on the desk. Behaviour and server actions are
    unchanged; the clients list now sorts what needs you first.
- **Decided**: D-27 (the name Dailie).
- **Bugs**:
  - React resets a form after every action passed as its `action`, which would discard what was
    typed when a save returns an error. The save bar's form calls its action from `onSubmit`.
  - Next injects hidden inputs at the start of a server-action form, so `:first-child` missed the
    first section of a sheet; the sheet uses `:first-of-type`.
- **Verified**: typecheck, lint, tests and the em dash check pass. The three client screens were
  checked in headless Chromium at 1440×900 and 390×844 against the local stand-in for Supabase,
  with the pointer cue, j/k, row clicks, the title handover, save, discard, Cmd/Ctrl+S, replacing
  and revoking a link (with a stand-in live link, not committed), and the retainer fields. The
  stand-in does not keep writes, so saved values were not checked after a reload.

## Phase 16: Moving to dailie.si (2026-10-09)

- **Built**: nothing new in code. The legal pages' contact address and the `EMAIL_FROM` fallback
  now use `hello@dailie.si`, and the README points at https://dailie.si.
- **Decided**: D-28 (dailie.si is the only home; priyanshurathod.com leaves the product).
- **Bugs**: on the old address, the site link in the dashboard pointed at
  `<slug>.dailies.priyanshurathod.com`, which never resolved. It works on dailie.si once
  `NEXT_PUBLIC_ROOT_DOMAIN=dailie.si` is set in Vercel.

## Phase 17: Files on Backblaze B2, and uploaded portfolio videos (2026-10-10)

- **Built**:
  - A storage layer (`backend/src/storage`) with two drivers: Backblaze B2 through its S3 API,
    and Supabase Storage, which stays in use until the `S3_*` variables are set. Every file path
    is unchanged, so database rows keep pointing at the right files after the move.
  - Browser-direct uploads to B2: one presigned PUT for files up to 32 MB, and for bigger ones a
    multipart upload in 16 MB+ parts, three at a time, each part signed for its exact size,
    retried with backoff, and resumed after an interruption from the parts the server says
    already arrived. The server completes it only after checking every part's size itself.
  - `/api/media/<path>`: public images and portfolio videos through a cached redirect to a signed
    link, limited to the public folders.
  - Portfolio video uploads (Work → project): MP4/MOV up to 10 GB, converted by the worker to a
    1080p H.264 web copy plus a poster (thumbnail if none is set); the original is deleted after.
    Migration 0006 adds `media_jobs` with service-role-only functions; replacing, removing or
    deleting a project's video cleans up its files.
  - `registerVersion` records the size storage reports instead of the size the browser sent.
  - `npm run storage:setup` (creates or checks the bucket, sets upload CORS and keep-latest
    lifecycle, then tests uploads, signed links, size enforcement and deletes) and
    `npm run storage:migrate` (copies Supabase files across, optionally rewrites stored URLs).
  - The worker cancels unfinished multipart uploads daily. Guide: `docs/STORAGE.md`.
- **Decided**: D-29 (Backblaze B2 through the S3 API, one private bucket, redirects for public files).
- **Bugs**:
  - Found while testing the uploader in Chromium: a part waiting to retry still went out after the
    upload was cancelled, because the cancel was checked only before the wait. It's now checked
    after the wait and at the start of each request.
  - A project's form kept the previous upload after "Add project" reset it, so the next project
    would have re-sent the same file. File fields now reset with their form, and the form can't
    be submitted while a file is still uploading.
- **Verified**: typecheck, lint and tests pass, including 7 new database tests for the video
  queue and its permissions and the web copy render (4K landscape, vertical, small, no audio, a
  broken file). The S3 flow (put, list, signed links, versioned deletes, single and multipart
  uploads, resume, completion checks, abandoned-upload cleanup) was run against a local
  S3-compatible server, and the browser uploader in headless Chromium against it, with an
  injected failure and a cancel then resume (bytes compared after). Not yet run against live B2:
  `npm run storage:setup` does that on Priyanshu's laptop once the key is in `.env.local`. The
  local server doesn't check signatures, so size enforcement is checked by `storage:setup` on B2.

## 2026-10-11 · Worker on a free host

- **Built**: the worker answers `GET /` with a status when `PORT` is set, so it can run as a
  Render free web service kept awake by an uptime pinger. `FFMPEG_THREADS` caps ffmpeg's encoder
  threads on small instances. Guide: `docs/WORKER.md` (Render free steps, what to expect, better
  options for real use).
- **Decided**: one worker on one Render account; not spreading it over several free accounts.
- **Verified**: typecheck, lint, tests; the status endpoint answered while the worker ran; the
  preview, poster and web copy renders pass with `FFMPEG_THREADS=1`.

## 2026-10-11 · Worker on Oracle Cloud

- **Built**: `scripts/server/install-worker.sh` (one-time server setup: Docker, read-only deploy
  key, clone, settings file, build, start, auto-update timer) and `update-worker.sh` (deploys new
  commits on `main` every 5 minutes; builds first, then waits for the current render to finish
  before swapping). `docs/WORKER.md` now leads with the Oracle steps; Render free is the fallback.
- **Decided**: D-30 (Oracle Always Free ARM, upgraded to Pay As You Go so it isn't reclaimed as idle).
- **Verified**: shellcheck on both scripts; the update flow (no change, behind `main`, worker not
  running) against a stubbed Docker and status endpoint. The image build couldn't be run here
  (no npm registry access from containers in this sandbox); it is the same `worker.Dockerfile`
  as before, and the first real build happens on the server.

## 2026-10-11 · Worker on Modal (on demand)

- **Built**: `worker.ts --once` (process everything waiting, then exit) and `--check` (minute
  tasks, then print how many jobs wait). Long renders refresh their job lock every 5 minutes so
  no second worker claims them. `infra/modal_worker.py` runs `run` (2 cores), a 5-minute `check`
  and a `kick` web endpoint, protected by `WORKER_KICK_SECRET`. The app calls the endpoint after
  queuing a preview, a portfolio video, or an admin retry (`after()`, so nobody waits on it).
  `.github/workflows/modal-deploy.yml` redeploys on pushes to `main`, once the Modal token is set.
- **Decided**: D-31 (Modal until the Oracle server exists).
- **Verified**: typecheck, lint, tests. `--check` and `--once` against a stand-in Supabase API
  (requests and output checked, including the stale-lock filter). The `kick` handler's password
  check (right, wrong, missing, and an unset secret). The Modal app loads with all three functions.
  Render cost from timed runs of our own render code on a 60-second 1080p clip, clean and grainy.
  Not deployed to Modal from here (needs Priyanshu's account).

## 2026-10-15 · Early access

- **Built**:
  - Migration 0009: `early_access_requests` (one row per email, status requested, approved or
    declined, source) and `early_access_codes` (SHA-256 only, use limit, optional expiry), RLS with
    `admin_read` only, service-role functions to record, redeem (atomic), review and approve, and a
    `BEFORE INSERT` trigger on `auth.users` that refuses an unapproved email.
  - The gate in sign-up, password sign-in and code sign-in (before any user is created or email
    sent); existing accounts sign in as before. `EARLY_ACCESS` switch, on when unset.
  - `/early-access`: the screen for an email without access (recorded automatically), with a
    code field that sends the person on to sign-up with that email.
  - Landing: an early access section laid out as a camera slate (email, optional name, what they
    cut), honeypot, per-IP limit; "get started" buttons lead there while the gate is on.
  - `/admin/early-access`: counts, requests with approve and decline, approve an email directly,
    create codes (shown once), disable codes. Audited. Approving sends no email.
- **Decided**: D-32.
- **Bugs**: none found in existing flows. `npm run seed:demo` and `npm run e2e` now approve their
  emails before creating users, or the new trigger would refuse them.
- **Verified**: typecheck, lint, tests (8 new database tests, 5 unit tests). The flows were
  clicked through in headless Chromium against a stand-in Supabase API (code sign-in, password
  sign-in and sign-up for an unknown email land on `/early-access`; a wrong code is refused; the
  landing form shows its saved state). Not run against live Supabase: migration 0009 is not applied.

## 2026-10-15 · Beta round: direct payments, admin inbox, legal, templates

Built:
- Clients pay editors by UPI or bank transfer: editor's UPI ID, QR and bank details in Settings; the client invoice shows a prefilled UPI QR, copyable bank details and an "I've paid" form; the editor confirms with "Mark as paid" (D-33, migration 0007).
- "Report a problem" in the dashboard and grouped error tracking (server, browser, worker), both shown in /admin (D-35, migration 0008).
- Legal: Terms and Privacy rewritten (DPDP rights, Grievance Officer, processors), new Refunds and cancellation, Shipping and delivery, and Contact pages; draft banner removed.
- Shop and custom domains shown as coming soon (D-34).
- Templates: video player capped to the screen height and sized to the real video shape (fixes the oversized Timecode featured video); hero names fit on one line; length limits on every portfolio field (D-36).
- Early access (D-32, migration 0009), see the entry above.

Not verified here: anything needing the live database, storage or email (cloud threads can't reach Supabase). Migrations 0007, 0008 and 0009 must be run on Supabase.

## 2026-10-15 · Admin console: authenticator app and team

- **Built**:
  - Migration 0010: `platform_team` (owner or admin, AES-GCM encrypted TOTP secret, recovery code
    hashes, last code step used, wrong-code count and lock, `sessions_after`, last unlock), RLS with
    `admin_read` on the safe columns only, no API writes, service-role functions for enrolment,
    counted attempts, unlock, recovery codes, Lock, add, remove and reset. A trigger keeps
    `profiles.is_platform_admin` equal to membership.
  - TOTP (RFC 6238) and recovery codes in `backend/src/security/totp.ts`, the signed unlock cookie
    in `backend/src/security/admin-unlock.ts`, renewed by `proxy.ts` while the console is in use.
  - `requireAdmin()` (`frontend/server/admin.ts`) replaces `requirePlatformAdmin()` on every admin
    page and action, including early access.
  - `/admin/enroll` (QR code from our own encoder, the key as text, confirm with a code, recovery
    codes shown once), `/admin/unlock` (one numeric field, autocomplete one-time-code, recovery code
    option), Lock and Team in the top bar, `/admin/team` (owner adds, removes, resets; admins view).
  - `ADMIN_OWNER_EMAIL` in `.env.example` and the README.
- **Decided**: D-37.
- **Bugs**: the black `/admin` page was ad blockers hiding `ad-` classes (fixed on main by the
  `pa-` rename); this branch is rebased on that commit and its new classes use `pa-` too.
- **Verified**: typecheck, lint, tests (16 new database tests, 10 unit tests including the RFC 6238
  and RFC 4226 vectors). Clicked through in headless Chromium against a stand-in Supabase API:
  owner set-up with a wrong then right code, recovery codes, the console, adding an unknown and a
  real account, Lock, a wrong code, unlock with the next code, a replayed code refused, a recovery
  code, a member's own set-up and their read-only team page. Not run against live Supabase:
  migration 0010 is not applied.

## 2026-10-16 · Bugs round 1: feedback, reviews, video invoices, staying signed in

- **Built**:
  - Client feedback: "Request changes" on the portal now has its own note box and refuses an empty
    request; the text is saved as a note on the version under review before the status changes.
    Client notes only land on the version currently open for review. The editor's video page
    counts open client notes per version tab, points at notes on another version, and offers
    "Show" when new feedback arrives (polls every 20 s while visible, never reloads the player).
  - `/dashboard/reviews` (Reviews in the sidebar and phone bar): cuts that need the editor
    (changes asked or open client notes), then cuts still with clients. Rows, the Overview panel
    and the notification emails open the exact version (`?v=`). Queue logic in
    `frontend/lib/review-queue.ts`. The sidebar count moved from Overview to Reviews.
  - "Invoice & payment" on every video page: its invoices through `invoice_items` (same rows as
    the Invoices screen), status, payment source (Razorpay, recorded by you, client says paid,
    checkout started), Mark as paid, Email, Open invoice, and Create invoice for approved
    one-time or open-tab videos without an open invoice (same `create_invoice` SQL, which refuses
    duplicates). Invoice status changes revalidate the whole dashboard.
  - Signed-in visitors of `/`, `/login` and `/signup` are redirected to the dashboard (or a
    same-site `?next=`) in `proxy.ts`. Sessions were already persistent Supabase cookies.
- **Bugs**: the likely cause of "feedback not showing" was the portal's separate Request changes
  button, which sent the status only, so changes typed in the note box without "Add note" were
  lost; and notes sat on the previous version once a new one was uploaded. No database change.
- **Verified**: typecheck, lint, tests (new unit tests for the review queue and the signed-in
  redirect). Reviews and the invoice panel screenshotted with sample data at 1440 and 390 px.
  Not run against live Supabase.

## 2026-10-16 · Landing page: template carousel clicks and scroll

- **Bugs**: clicking a template card never opened its sample site (laptop and phone): the
  carousel captured the pointer on press, which retargeted the click to the stage. Scrolling
  through the section stuttered, worst on phones: three same-origin sample sites ran live in
  1440 by 900 iframes under moving 3D transforms, on the page's own main thread.
- **Built**: a press becomes a drag only after 8px of mostly sideways movement (capture starts
  then), so taps open the sample and vertical swipes scroll the page. Each card now shows a
  still (`frontend/public/templates/<key>.webp`, made by `scripts/template-posters.mjs`); on
  laptops only the centred card loads its live sample, which shows while the cards are at rest
  and is hidden and paused (`PAUSE_ATTR` in `templates/motion-utils.ts`) while they move or
  when it isn't centred. Phones get the stills only. The pinned section is shorter on phones.
- **Verified**: production build in headless Chromium at 4x CPU throttle while scrolling the
  section: phone frames 56 ms to 18 ms on average with no long tasks, laptop 72 ms to 29 ms.
  Clicks open `/demo/<key>` on both; drags and horizontal swipes still move the cards.
  Re-run the poster script after changing a template's hero.

## 2026-10-16 · Bugs round 3: lighter 1080p watermark, watermark text, phone Sign in, UPI name

Built:
- Review previews keep two marks only: one line drifting across the lower part of the frame and
  the timecode in the corner. The top line (client name · PREVIEW · NOT FOR DISTRIBUTION) and the
  big centre PREVIEW are gone; Priyanshu said all of them together made cuts look cheap.
- Previews are 1080 on the short side (4K or 2K landscape becomes 1920x1080, vertical becomes
  1080x1920, smaller sources are never upscaled), lanczos scaling, CRF 20 capped at 8 Mbps, AAC
  160k, so clients can judge grade and sharpness. Text sizes follow the short side.
- Settings → Review watermark: the editor's own line (`editors.watermark_text`, migration 0011,
  80 characters, no control characters). Empty means "<STUDIO NAME> · WATERMARKED REVIEW COPY".
  Only previews made after saving use it. Shared rules in `backend/src/domain/watermark-text.ts`.
- Phone landing header shows a compact "Sign in" next to "Get early access" (it was hidden
  under 720px).

Bugs:
- UPI QR showed "PRIYANSHU SAXENA" although the payee name was "Priyanshu Rathore". Not our
  encoding: the QR's `pn` is the name exactly as typed (now covered by a test). UPI apps show the
  name the bank registered for the UPI ID in `pa`, so `priyanshu@slc` belongs to an account named
  Priyanshu Saxena. The settings hints now say this and ask editors to scan their own QR before
  sharing an invoice; the portal tells clients to check the name before paying.

## 2026-10-18 · Keyframe: the flagship template for motion designers

Built (`frontend/templates/keyframe/`, the fourth template; Priyanshu asked for one template at
a time, for motion designers, as the best of all):
- Hero: the editor's name is a live comp of letter layers. It loops through four type studies
  (hop, stretch, roll, weight): keyframe tracks with a per-letter stagger, moving the display
  face's own width and weight axes. A timeline under it plays, pauses and scrubs (keyboard too),
  with study bars, keyframe diamonds and 24 fps timecode. One letter is always selected like a
  layer (box, handles, anchor, motion path); hovering or tapping selects another. The name sits
  in title-safe guides that read out the stage's size, and a pointer or finger near it widens
  and thickens the letters on springs. The fit keeps one line unless breaking makes the name a
  good deal bigger (phones get two lines).
- Graph editor: a working cubic Bezier editor (drag or arrow keys, four presets, copy as CSS).
  Every animation on the site runs on that one curve (`--kf-ease` in CSS, a solver in JS), and
  the choice lasts for the visit. Also in a header popover.
- Reel: the showreel link when it plays here (loads on click); otherwise an auto reel that cuts
  the editor's own work together (2 to 8 pieces, wipes through the curve, each piece at its real
  ratio, uploaded videos play muted, a clip timeline with pause); otherwise the featured piece's
  video. The frame opens from an inset card as it scrolls in.
- Work: justified rows at each piece's real aspect ratio, in CSS alone (on phones squares and
  verticals pair up at one height). Type filters move the tiles (FLIP) through the curve. A
  tile's media morphs into the project page (React ViewTransition). Uploaded videos loop
  silently on hover, or while in view on touch screens.
- About with an "effects stack" of tools, stats that count up through the curve, capabilities,
  process drawn as keyframes on a value graph with a scroll playhead, notes, and contact
  ("Add to render queue"). Project page: kinetic title, properties panel, player, next piece.
- Anchor-point cursor with labels and an X/Y readout over the hero (desktop mice only).
- Display headings fit their column: a long word ("Capabilities") scales the line down
  instead of running off a phone.
- Palettes Comp, Plate and Klein; faces Science Gothic and Anybody (variable, with width axes),
  Instrument Sans for text. Sample motion-designer profile with animated SVG loops in every
  aspect ratio. Picker sketch, landing poster (the poster script now hides the dev badge),
  footer link.
- `tests/unit/keyframe.test.ts`: curve solver, presets, clamping, comp schedule, stagger,
  loop and timecode. 217 tests pass; typecheck and lint clean.

Checked at 1440, 1024 and 768 (touch) and 390 (touch), all palettes and faces, the project
page, and reduced motion (everything holds at rest, the reel waits for Play): no horizontal
scroll, no console errors.

Decided: D-38.

Bugs:
- The phone menu lived inside the blurred header, and a backdrop filter makes its element the
  containing block for fixed children, so the menu was only as tall as the bar. It now sits
  beside the bar.

## 2026-10-19 · Keyframe v2: the page holds still, the work moves

Priyanshu found v1 "too heavy, vibe coded and not well organized" and asked for the design to be
thought through again from research (brief: /mnt/project-files/notes/2026-10-18-keyframe-v2-design-brief.md,
about 45 motion portfolios studied). v2 rebuilds `frontend/templates/keyframe/` on one idea: a
keyframe is a still that defines the motion around it, so the page is quiet and only the work moves.

Built:
- System: a 4/8/12 column grid with a sticky label rail on desktop, five type sizes, hairlines
  instead of boxes, palettes Paper, Concrete and Night, display faces Archivo and Bodoni Moda.
  Every duration is a count of 24 fps frames on one site curve; visitors can change the curve
  from Timing in the footer and the whole site follows it. Old v1 palette and face keys map to the
  new ones, so saved themes keep working.
- Name: resolves once per session at a constant width (the font axes move, the length holds),
  then docks into the header as the page scrolls, on CSS scroll timelines with a JS fallback.
- Reel: the showreel link, or an auto cut of the editor's own work at each piece's real ratio.
- Work: a row composer that lays pieces out by shape, filters written as a sentence with counts
  (shareable as `?work=`), hover play with a mouse, centre play on touch, one video at a time,
  and an Index view (an editor's bin) whose monitor glides to the hovered row and scrubs its video.
  Tiles morph into the project page and back (React ViewTransition).
- Project page: layout follows the piece's ratio, a hand-built player (keys, scrub, sound, full
  screen), next piece. About with credits, process and quotes; Contact with a fitted email.
- Demo: a fictional motion designer with free-licensed stills and loops (Pexels, Unsplash; 5 MB,
  credits in `public/templates/keyframe-demo/CREDITS.md`). New picker sketch and landing poster.
- Review: four reviewers (React, accessibility, layout, performance) found 44 confirmed issues,
  all fixed and re-checked, among them: the phone menu kept the page locked after rotating and let
  focus wander behind it; phones played the reel and a tile at once; the name could vanish and
  resolve again on slow devices; Save-Data broke hydration; Grid and Index switched with no
  transition; clicks went through the header bar to the work under it; reduced motion still
  scrubbed videos. The contact form (shared by all templates) now announces its result.
- 266 tests pass (keyframe tests rewritten: curve, layout over 496 sequences, fit, data, CSS clock);
  typecheck and lint clean.

Checked at 390, 430, 768, 1024, 1280, 1440, 1920 and 2560 wide, all palettes and faces, reduced
motion, 0, 1, 3, 11 and 30 pieces, 2 and 30 letter names, missing portrait, bio, email and quotes,
and real video playback (reel cuts, hover, Index scrub, player keys).

Decided: D-39.

Bugs:
- `.tpl-kf p { font-size: inherit }` beat the type classes; resets now sit inside `:where()`.
- A keyframes block for an element whose base opacity is 0 needs an explicit `to`, or it animates 0 to 0.
- The test Chromium cannot decode H.264, so video checks serve VP9 copies in its place.
- The Play chip unmounts once the film starts, which dropped focus and the player's keys.
- A remembered Index view still appears after hydration (it lives in localStorage); serving it
  from the server needs a cookie, left for later.

## 2026-10-24 · Every template is editable: its own settings, its own editor

Priyanshu: templates were "fixed"; each one should have its own customisable theme, texts and
photos, and picking a template should open all of its settings in the dashboard.

Built:
- `frontend/templates/settings.ts`: a template declares its settings as groups of fields (text,
  toggle, select, colour, image, several images, video, and repeatable lists of those). One
  sanitizer keeps only what the schema allows (text cut to its limit, links http(s) or the app's
  own files, hex colours), one resolver fills in defaults, and `reader()` gives templates typed reads.
- Values live in `editors.content.templates[<template key>]`, so each template keeps its own and
  switching back finds them. No migration: `content` is already the editor's own jsonb.
- Every template gets a Colours panel (background, text, accent) on top of its palettes. Muted text
  and lines are re-mixed so they keep their place between background and text.
- Timecode, Contact Sheet, Broadcast and Keyframe declare their settings: every nav label and
  button, section headings and markers, each section on or off, an About portrait separate from the
  profile photo, contact headings and send button, footer and project-page labels. With nothing
  saved they render exactly as before (checked by comparing the rendered text of all four demos).
- Dashboard › Site: "Customise <template>" under the picker, drawn from the schema: panels on the
  left, fields on the right, character counts, reset to default per field and per panel, a dot on
  changed panels, a contrast warning on colours, a sticky Save bar that says when there are unsaved
  changes, and a Preview link. Profile and Sections are labelled as shared by every template.
- Upload purposes `site-image` (12 MB) and `site-video` (MP4/WebM, 100 MB), both public.
- `/preview/<template>` now uses the editor's palette when previewing the template in use.
- `templates/` (Priyanshu's own template sources) is left out of lint and the test run.

Decided: D-40.

## 2026-10-24 · Daydream: Template 1, rebuilt as ours

Priyanshu's Template 1 ("The Editor's Desk") joins Dailie as **Daydream**. He chose to keep
everything as it is, with the copied parts replaced (D-41).

Built:
- `frontend/templates/daydream/`: a desk floating in a peach sky. Every object on the desk shows a
  note on hover and does something on click (copy the email, open the newest film, a small pop-up).
  Scrolling pins the stage and dives the camera into the laptop: the screen is mapped with a
  projective transform (`geometry.ts`), and the editing screen on it turns into the selected work,
  which then slides sideways while a paper plane follows a dotted line.
- Also on the desk (the rest of the projects), The path so far (pinned sideways panels, outlined
  years, a year scrubber), About (his drawn editor whose eyes follow the cursor and blink, tags, a
  game of catching editing notes from floating bubbles, three cards, chips, a barbell card that
  loads plate by plate), and Contact (the sky follows the visitor's time of day; pull the paper
  plane back in the slingshot and land it in the mailbox to copy the email; Enter on the plane
  throws a perfect one). Typing "hire" opens a one-card summary.
- Case pages read the project description as an opening plus "## " beats: the film with numbers
  on its lower edge, In short, then the beats with a map of the acts and a plane that flies down it
  as you read, and the next case.
- Settings for every word, toggle and list (desk notes, milestones, editing notes, steps, sky, CV
  upload as PDF or link). New field kinds: `select`, and `link` with an optional PDF upload
  (upload purpose `site-file`, 10 MB).
- Phones and reduced motion get the same content as a plain scroll: no pinning, swipeable cards,
  stacked milestones. Hand-rolled wheel smoothing and the custom cursor only run with a mouse.

Pictures (later the same day): Priyanshu drew four versions of each of the 13 pictures in
ChatGPT; one of each was picked, cut to its outline and saved as webp (1.5 MB together). The desk
had no paper plane, so the chosen plane is set on it, resting by the coffee. The slingshot's own
pouch and inner bands were painted out so the game draws live bands from its rings to the plane.
`scene.ts` now holds the new laptop screen corners, hotspots, a mailbox per sky and the slingshot
rings. Phones crop the contact sky to keep the mailbox in view.
- **Verified**: typecheck, lint, tests; headless Chromium at 1440×900 and 390×844 (dive, path,
  about game, slingshot pull and keyboard landing) and reduced motion, no page errors.

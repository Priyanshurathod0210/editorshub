# Night redesign: handoff to finish it

This file lets any Claude Code session (a cloud thread, or a CLI session on
Priyanshu's laptop in `C:\hub`) finish the Night redesign and take it all the
way to production if the thread that started it stops. Read it top to bottom
before touching anything, then work through section 4 in order.

Ask Priyanshu before you merge, deploy, run migrations, or email anyone. He
merges PRs himself.

---

## 1. Where things stand

**Status as of 2026-10-05 20:05 UTC.** The thread that wrote this file updates
this block in every checkpoint commit. If the block is older than the latest
commit on the branch, trust `git log` over the block.

| Part | State |
| --- | --- |
| Landing page, marketing nav and footer, pricing | Done. On `main` (PR #7, merged 2026-10-05) and live. |
| Dashboard shell: sidebar, top bar, command palette (Ctrl K), phone tab bar | Done. On `main`, live. |
| Dashboard overview (`/dashboard`) | Done. On `main`, live. |
| Shared building blocks: `Segmented`, `.pick`, `.note`, `.meter`, `Section icon=` | Done. On `main`, live. |
| Motion engine, glass engine, depth icons | Done. On `main`, live. |
| Docs: DESIGN.md "Night", DECISIONS D-02 and D-22 to D-24, CLAUDE.md | Done. On `main`. |
| Group **clients** (clients, projects, editor review screen) | Done. On `main` (PR #9, merged 2026-10-05 with this group only). |
| Group **money** (invoices, inbox, shop, invoice document) | Done. In PR #10. |
| Group **site** (site, portfolio work, settings) | Done. In PR #10. |
| Group **auth** (sign in, sign up, code entry, onboarding, error pages) | Done. In PR #10. |
| Group **portal** (the client portal) | Done. In PR #10. |
| Group **admin** (platform admin, icon, demo and preview bars) | Done. In PR #10. |
| Integration, checks, screenshot QA, review, Phase 14 log, PR | Steps 1 to 6 done in the cloud (see below). PR #10 is a draft waiting on CI, then step 7. Steps 4 (real data, Firefox, Safari) and 8 need Priyanshu's machine. |

**Branch:** `claude/zealous-bell-numr8r`. PR #9 from it merged into `main` with the clients
group only; the later commits on the same branch are in **PR #10** (a new PR from the same
branch; GitHub shows only the unmerged commits). PRs #7 and #8 were merged from
`claude/interactive-redesign-ne059t`. Push new commits on top of `claude/zealous-bell-numr8r`
as fast-forwards; don't rebase or force-push either branch.

**Cloud checks done for PR #10** (2026-10-05): typecheck, lint, 81 tests and the production
build pass; the backend and `actions.ts` diffs against `main` are empty; every screen checked at
1440×900 and 390×844 against a local Supabase stand-in; print emulation of both invoices;
reduced motion; a keyboard walk; a console sweep with no errors and no `[glass]` warnings; the
editor site and demos pixel-diffed against `main`. Screenshots are in
`docs/screenshots/2026-10-05-night/`, the log in `docs/PHASES.md` Phase 14.

**Anything that is not in a commit on the branch was lost** when the thread
stopped (cloud containers are thrown away). Check `git log origin/claude/zealous-bell-numr8r`:
each checkpoint commit says which groups it contains. Redo any group that is
not there, from its brief in section 3.

---

## 2. Setting up a session

### Read first

1. `CLAUDE.md` (project rules), then `DESIGN.md` from the heading
   "Night: the current platform system (2026-10-05)" to the Sundown heading.
2. `docs/DECISIONS.md`: D-02, D-22, D-23, D-24.
3. This file.
4. Look at the finished screens to learn the bar: `/` (scroll the whole page)
   and `/dashboard` (the overview, sidebar, Ctrl K palette).

### What Priyanshu asked for (2026-10-05, his words)

> "the dashboard is below okay, it is looking so vibe coded, i want complete
> scroll mechanics engineering, proper master level software engineer work not
> just some shortcut coding [...] build me a proper cursor interactive, scroll
> interactive beautiful but minimal visuals landing page, plus the dashboard
> should follow the same vibe but the dashboard should be minimal as it will
> follow work ethics all of the professional will be done there"

> "add liquid glass wherever possible, icons should have proper real time depth"

His quality bar: production grade, on par with Linear, Vercel or Frame.io.
Calm, precise, consistent. Not a reskin with darker colours.

### On the laptop (`C:\hub`, real data)

```
git fetch origin
git checkout claude/zealous-bell-numr8r
git pull --ff-only
npm ci
npm run dev:web                     # http://localhost:3000
```

Sign in with the demo studio from `demo-account.local.json` (password login
works). Screenshot every dashboard screen with real data:

```
npx tsx --env-file=.env.local scripts/dashboard-shots.ts ./shots
```

That script covers the 12 dashboard screens at 1440×900. For phone size,
public pages and the portal, use `node scripts/shots.mjs <url> <outDir> --w 390 --h 844`
(set `CHROME_PATH` if Chrome is not in the default Windows location), or open
the pages in Chrome with device emulation.

### In a cloud thread (no real data)

Cloud containers cannot reach Priyanshu's Supabase. Pages that need no data
(`/`, `/pricing`, `/login`, `/signup`, a 404, `/demo/timecode`,
`/demo/contact-sheet`, `/demo/broadcast`) render fine. Signed-in screens and
the portal need data. The thread that wrote this file used a throwaway local
stand-in for Supabase that is not in the repo. Options, best first:

1. Do the visual QA on the laptop (above).
2. Use the Vercel preview URL that every push to the PR gets, if Vercel's
   environment variables are also set for **Preview** (the deploy guide only
   set them for Production, so check first).
3. Build a small stand-in: a local HTTP server that answers the PostgREST
   (`/rest/v1/<table>`) and Auth (`/auth/v1/user`) requests the pages make,
   with sample rows, and point `NEXT_PUBLIC_SUPABASE_URL` at it for `next dev`.
   Never commit it with real keys.

Chromium for screenshots in cloud containers is at `/opt/pw-browsers/chromium`
(`playwright-core` is in `node_modules`). Do not run `playwright install`.

### Rules that bite

- **No em dashes anywhere** (UI copy, code, comments, docs, commits, PR text,
  sample data in screenshots). Use a colon, a comma or " · "; empty values show
  "-". Check with `node scripts/check-dashes.mjs`.
- `next dev` rewrites `frontend/AGENTS.md` and puts an em dash back. Before
  every commit: `git checkout frontend/AGENTS.md`.
- Money is integer paise and is formatted with the existing helpers. This
  redesign changes **no** behaviour: server actions, data fetching, auth,
  redirects, form field names and validation stay exactly as they are.
  `git diff origin/main -- backend/` must stay empty, and so must the logic in every
  `actions.ts`.
- Commits end with the two trailer lines the session's attribution rules give
  you (a `Co-Authored-By:` line and a `Claude-Session:` link). Never put a
  model name in a commit or PR.

---

## 3. The six remaining groups

Every group follows the same spec (3.1) and its own brief (3.2 to 3.7). A
single session can do them one after another. Order that suits the code:
clients, money, site, auth, portal, admin (portal after clients and money,
because it renders `review-player.tsx` and `invoice-view.tsx`).

### 3.1 The spec for every screen

**The Night system** (in `frontend/app/globals.css`; read it first)

- Ground near-black (`--color-canvas` #0b0b0c). Type: ink #f2f2f3, body
  #9d9da6, muted #6b6b74. Lines: `--color-hairline`, `-soft`, `-strong`.
  One accent: the record red `--color-rec`, only for "live" or "needs you",
  never decoration. Status tones `--color-success`, `--color-warning`,
  `--color-preview`, `--color-error`, `--color-error-ink`, tuned for dark.
- Type: display is Mona Sans wide (`.display-sm/md/lg/xl`, or `font-display`
  with `font-stretch` 112% to 125%); UI is Inter (default); mono is JetBrains
  Mono (`font-mono`) for IDs, invoice numbers, timecodes and amounts in tables
  (with `.tabular`).
- Tokens and shared classes only. No hex colours in TSX, except a value handed
  to a third party that cannot read CSS (Razorpay's theme colour). These are
  leftovers from the old light theme and now render white on white or
  invisible: `bg-white`, `text-black`, `bg-black`, `accent-black`, `bg-ink`
  with `text-white`, `#171717` rings, `hover:bg-canvas-soft` (now darker than
  the card; use a faint white hover).
- Shared classes: `btn`, `btn-primary` (white capsule, dark label),
  `btn-secondary` (glass capsule), `btn-danger`, `btn-sm`; `input`, `label`,
  `hint`, `select.input`; `card` (lit slab: its rim catches the cursor light
  inside `.dash-page`), `card-dark`; `badge`, `badge-dot`,
  `badge-success/warning/preview/error/dark`; `table`; `caption-upper`;
  `display-*`; `tabular`; `pick` (selectable tile wrapping a radio or
  checkbox); `note`, `note-error/success/warn/info` (inline notices); `meter`
  (`<div className="meter"><i style={{"--k": 0.4}} /></div>`, add `is-hot`
  near a limit); `seg` (see `Segmented`). Overview styles you may reuse from
  `frontend/app/dashboard/dashboard.css`: `dash-panel`, `dash-panel-h`,
  `dash-queue`, `dash-log`, `dash-quiet`, `dash-stat`.
- Components: `frontend/components/ui.tsx` (`PageHeader`, `Section` with
  optional `icon` and `id`, `Field`, `EmptyState` with icon, `Stat`,
  `StatusBadge`, `fmtDate`, `timecode`, `Mono`);
  `frontend/components/dash/segmented.tsx` (`Segmented`: mutually exclusive
  views as links with a sliding lens, already on `/dashboard/invoices`; hrefs
  are full paths such as `/dashboard/deliverables/d1?v=x`);
  `frontend/components/icons/icon.tsx` (`Icon`, a line glyph) and
  `depth-icon.tsx` (`DepthIcon`, a 3D glyph lit live by the cursor: use it
  sparingly for section headers via `Section icon=`, empty states and a key
  figure; never in dense rows or tables). Glyph names are in
  `frontend/components/icons/glyphs.ts`.
- **Liquid glass** (`frontend/components/glass/glass.tsx`: `Glass` and
  `useGlass`): for floating chrome over moving content (a sticky action bar,
  a floating toolbar, a popover), not for ordinary cards. Two hard rules from
  real Chromium bugs (DESIGN.md "Night", D-24):
  1. Refracting glass paints nothing outside its own box: no outer
     box-shadow, no outline, content clipped (`.glass.is-liquid` enforces
     this). Cast a drop shadow from a sibling, like `.cmdk-shade` in
     `dashboard.css`. Development builds log `[glass] ... paints outside its box`
     when this is broken.
  2. No ancestor of a glass element may have opacity below 1, `filter`,
     `clip-path`, `mask` or `mix-blend-mode`, even while animating, or the
     glass stops seeing the page behind it. Every dashboard screen fades in
     the direct children of `.dash-enter` for 520ms (`app/dashboard/template.tsx`),
     so in-page glass refracts only after that.
- **Motion**: hand-rolled only (`frontend/lib/motion`: ticker, springs,
  easing). No animation libraries. In the dashboard, motion serves feedback
  and navigation only (a lens sliding, a value updating, a hover light); no
  decorative fade-ins. Honour `prefers-reduced-motion` everywhere. Pause
  anything that loops when it is off-screen.
- **Layout**: 24px between sections, 16px inside; clear hierarchy;
  right-aligned tabular amounts; one primary action per view. Check 1440×900
  and 390×844 (phones have a floating tab bar at the bottom: leave room).
  Touch targets at least 40px on phones.
- **Accessibility**: AA contrast, visible focus, real labels, `aria-current`
  for current items, everything keyboard reachable, status never by colour
  alone.
- **Copy**: short and plain. No em dashes.

Each group gets **one** stylesheet whose class names share a prefix (paths
below), imported by the pages that need it. Shared files (`globals.css`,
`dashboard.css`, `ui.tsx`, `components/{dash,glass,icons,motion,landing}`,
`lib/**`) may be changed when a screen genuinely needs it; afterwards check
the landing page and the overview still look right.

Sample ids used in the briefs (stand-in data): clients c1 to c4, engagements
e1 to e4 (e2 is a retainer), deliverables d1 to d7 (d1 has review notes),
invoices i1 to i5, projects p0 to p5. With real data, pick equivalents.

### 3.2 clients: clients, projects and the editor's review screen

- Files: `frontend/app/dashboard/clients/**`, `frontend/app/dashboard/engagements/**`,
  `frontend/app/dashboard/deliverables/**`. Stylesheet
  `frontend/app/dashboard/clients/clients.css`, prefix `cl-`. Renders
  `components/review-player.tsx` as is (the portal group restyles it).
- Pages: `/dashboard/clients`, `/dashboard/clients/<id>`, `/dashboard/clients/new`,
  `/dashboard/engagements/<id>` (one-time and retainer), `/dashboard/deliverables/<id>`.
- Known breakages: `accent-black` checkboxes (client and engagement pages);
  the `#171717` selection ring in `engagement-fields.tsx` (make the billing
  type choice `.pick` tiles: one-time, monthly retainer, open tab, each with a
  one-line explanation); "See plans" on `clients/new` is white on white;
  deliverable version tabs use `bg-ink text-white` (use `Segmented` with full
  hrefs); the upload progress bar uses `bg-ink` (use `.meter`); dark hovers.
- Clients list: monogram, name and company, active projects, outstanding
  amount (tabular, right-aligned), portal link state, last activity from data
  already fetched. Empty state with the clients `DepthIcon`.
- Client detail: name, company, email; projects with billing type and
  progress; the portal link block (create, expiry, email toggle, copy) made
  prominent; invoices; the details form. What needs attention comes first.
- New client: reads as two steps (who, then the first project and how it is
  billed) without changing field names.
- Engagement detail: videos with status, price and lock state; add a video;
  settings. Retainers show the plan clearly.
- Deliverable page: a professional review app. Player and versions on the
  left, timecoded notes on the right on desktop, stacked on phones; upload a
  new version with progress; details form; a quiet danger zone for delete.

### 3.3 money: invoices, inbox and shop

- Files: `frontend/app/dashboard/invoices/**` (keep its `Segmented` filter),
  `frontend/app/dashboard/messages/**`, `frontend/app/dashboard/shop/**`,
  `frontend/components/invoice-view.tsx` (also used by the portal invoice
  page), `frontend/components/print-button.tsx`. Stylesheet
  `frontend/app/dashboard/invoices/invoices.css`, prefix `iv-`.
- Pages: `/dashboard/invoices`, `/dashboard/invoices?status=paid`,
  `/dashboard/invoices/<id>` (one open, one paid), `/dashboard/messages`,
  `/dashboard/shop`, and the portal invoice page to check `InvoiceView` there.
- Known breakages: `accent-black` checkboxes (manual invoice form, shop twice).
- Invoices list: figures strip, the filter, then a precise table (mono
  numbers, client, type, issued date, status badge, right-aligned totals; the
  whole row clickable if done accessibly). A tidy manual invoice form.
- Invoice detail: `InvoiceView` as a refined document (number, status, dates,
  from and to, line items, total) beside an actions rail (send, mark paid
  offline, void, print). **Printing must give a clean black-on-white document
  with no dashboard chrome**, for both the dashboard and the portal invoice.
  Verify with print emulation (Playwright `page.emulateMedia({ media: "print" })`).
- Messages: an inbox. Unread gets the record red dot and stronger type;
  sender, email, time, message; existing actions (reply, mark read, delete).
  Empty state with the messages `DepthIcon`.
- Shop: visibility, products as a tidy grid or list (cover, title, price,
  published), add product, orders as a table.

### 3.4 site: the editor's site, portfolio and settings

- Files: `frontend/app/dashboard/site/**`, `frontend/app/dashboard/work/**`,
  `frontend/app/dashboard/settings/**`, `frontend/components/file-upload.tsx`,
  `frontend/components/copy-button.tsx`. Stylesheet
  `frontend/app/dashboard/site/site.css`, prefix `st-`.
- Pages: `/dashboard/site`, `/dashboard/work`, `/dashboard/work/<id>`,
  `/dashboard/settings`. `/dashboard/settings#plan` and `#payments` must still
  land on those sections (the sidebar and overview link there).
- Known breakages: `accent-black` (site twice, `work/project-fields.tsx`
  twice); `#171717` rings on the template and character pickers in
  `site/page.tsx` (make them `.pick` tiles: template tiles show the palette
  swatches and a small, true-to-template preview; character tiles show the
  character); the settings storage bar uses `bg-ink` (use `.meter`, `is-hot`
  over 90%).
- Site: publishing (address, custom domain and verification state, publish
  toggle), template and palette, profile, character, sections, a "View site"
  action, `Section` icons so the page scans.
- Work: the projects list with its reorder, featured and published controls,
  compact and precise; add project; project detail.
- Settings: plan (name, state, trial days left, storage as `.meter`),
  Razorpay connection (key fields, webhook URL with copy), invoicing and
  retainer defaults, export, a quiet danger zone (delete account). Keep the
  section ids `plan` and `payments`.
- `file-upload.tsx`: a drop zone, with `.meter` progress if it already reports
  progress. `copy-button.tsx`: a brief, accessible "Copied" confirmation.

### 3.5 auth: the front door

- Files: `frontend/app/(auth)/**` (`actions.ts` keeps its behaviour),
  `frontend/app/onboarding/**`, `frontend/components/otp-input.tsx`,
  `frontend/components/action-form.tsx`, `frontend/components/error-panel.tsx`,
  `frontend/app/not-found.tsx`, `frontend/app/error.tsx`. Stylesheet
  `frontend/app/(auth)/auth.css`, prefix `au-`.
- Pages: `/login`, `/signup`, `/login/verify?email=...`, the signup verify
  page, `/onboarding` (a signed-in account with no studio yet), a 404, and a
  form error (submit an empty login form).
- Known breakages: the auth layout still renders the deleted `.auth-sun-*`
  classes (a big black circle); `otp-input.tsx` uses `bg-white` (white digits
  on white) and a `#171717` focus ring; `action-form.tsx` shows errors in a
  light pink `bg-[#fef3f2]` box (use `.note note-error`, success as
  `.note note-success`); onboarding pickers use `#171717` rings (use `.pick`).
- Layout: carries the landing page's vibe. Split screen: the form on one
  side, and on desktop an expressive panel built from our own pieces (the
  Record-dot wordmark and Sundown mark from `frontend/components/wordmark.tsx`,
  Mona Sans display type, a quiet hand-rolled animated visual such as a slow
  sunset light over horizon lines that reacts to the cursor through
  `getLight()` in `frontend/lib/motion/pointer.ts`, frozen under reduced
  motion and off-screen). Phones get the form with the wordmark only. No
  images over the network, no libraries.
- Forms: one column, clear labels, full-width primary button, quiet secondary
  paths. The 6-digit code: six boxes, large mono digits, the focused box
  clearly lit, and pasting a whole code still works.
- Onboarding: site name, address with a live URL preview, one line about
  your work, template and character tiles. Keep field names.
- `error-panel.tsx`, `not-found.tsx`, `error.tsx`: calm pages with the
  wordmark and one clear way back.

### 3.6 portal: what the editor's clients see

- Files: `frontend/app/c/[token]/**` (`actions.ts` and the download route
  keep their behaviour), `frontend/components/review-player.tsx` (also on the
  dashboard deliverable page: check both), `frontend/components/pay-button.tsx`,
  `frontend/components/auto-refresh.tsx`. Stylesheet
  `frontend/app/c/[token]/portal.css`, prefix `pt-`. Renders `invoice-view.tsx` as is.
- Pages: `/c/<token>`, `/c/<token>/d/<id>`, `/c/<token>/invoices/<id>`,
  `/c/badtoken` (broken link), and `/dashboard/deliverables/<id>`. Get a real
  token by creating a portal link on a client's page.
- Premium, calm and trustworthy, branded by the editor (their name and avatar
  or character), with Dailies credited quietly in the footer.
- Known breakages: **"View and pay" on the portal home is white on white**
  (the main payment button); `accent-black` on the consent checkbox and in
  `review-player.tsx`; review-player's `bg-black`, white-bordered markers,
  `bg-preview` and `bg-ink` markers tuned for light; the `.card-dark` "To pay"
  panel; dark hovers.
- Home: a greeting in display type; what needs the client first (to review,
  to pay); the "To pay" panel with a clear pay action; projects with their
  videos and states; paid invoices.
- Deliverable: the review player as a professional review tool (video well,
  timeline whose note markers differ by author, client vs editor, resolved
  dimmed, keyboard focusable; mono timecodes; notes beside it on desktop);
  approve and request-changes forms; consent; locked, waiting and unlocked
  states with download. Keep every behaviour (timecode capture, seeking,
  posting notes).
- `pay-button.tsx`: Razorpay cannot read CSS variables, so its theme colour
  stays a literal; pick one that suits Night and say why in a short comment.
  The payment flow stays exactly as it is.
- `error.tsx`, `loading.tsx` and the broken-link page: calm and clear.

### 3.7 admin: platform admin and loose ends

- Files: `frontend/app/admin/**` (actions keep their behaviour),
  `frontend/app/layout.tsx` (only the viewport `themeColor` and metadata
  colours), `frontend/app/manifest.ts`, `frontend/app/icon.svg`,
  `frontend/app/s/[site]/paused.tsx`, the floating bars in
  `frontend/app/demo/[template]/page.tsx`, `frontend/app/demo/[template]/work/[id]/page.tsx`
  and `frontend/app/preview/[template]/page.tsx`, and
  `frontend/components/device-mockup.tsx` (dead code: delete it if nothing
  imports it). Stylesheet `frontend/app/admin/admin.css`, prefix `ad-`.
- Pages: `/admin` (a platform admin account), `/demo/timecode`,
  `/demo/contact-sheet`, `/demo/broadcast`, `/preview/timecode`, a published
  editor site at `/s/<slug>`.
- Admin: an operator's console. Header with the Sundown mark and a "Platform
  admin" badge; figures (editors, paying, MRR, client GMV); the editors table
  with search and a compact inline plan override; suspend and restore; the
  watermark queue (failed jobs stand out, mono `last_error`, retry); payment
  events. Dense but calm.
- `themeColor` in `app/layout.tsx` and the colours in `app/manifest.ts` match
  the Night ground (#0b0b0c). `app/icon.svg` still uses the old Sundown
  palette (#16130f, #f4efe6, #ff5a1f): update it to match `SundownMark` in
  `frontend/components/wordmark.tsx` as it renders now.
- The demo and preview bars float over templates that may be light or dark:
  a small dark glass capsule with clear contrast on both (mind the two glass
  rules).
- `paused.tsx` renders on the editor's own domain: neutral and minimal.
- Templates (`frontend/templates/**`) must not change. Afterwards, `/s/<slug>`
  and the three demos must look exactly as before.

---

## 4. Steps to production

Tick these off in order. Commit and push after each step that changes files,
so nothing is lost if the session stops.

### Step 1. Retheme the groups

For each group in section 3: take before screenshots, rebuild the screens,
then check them at 1440×900 and 390×844 until they are genuinely good. Then:

```
npm run typecheck
npm run lint
node scripts/check-dashes.mjs
git checkout frontend/AGENTS.md
```

Checkpoint commit per group (or per pair), for example
`Night: clients, projects and the review screen`, and push. Update the status
block in section 1 in the same commit.

### Step 2. Open the draft PR (first push only)

If no open PR exists for the branch, open a **draft** PR to `main`. Body:
a "Before:" paragraph, an "After:" paragraph, one sentence on what changes if
not obvious, then a short "How" paragraph. Include screenshots (see step 5).
CI (`.github/workflows/ci.yml`: lint, typecheck, tests, build) runs on every
push. Red CI on this PR is always work now.

### Step 3. Full checks

```
npm run typecheck
npm run lint
npm test
npm run build
node scripts/check-dashes.mjs
git fetch origin
git diff origin/main -- backend/        # must be empty
git diff origin/main -- '*actions.ts'   # should be empty: actions keep their behaviour
```

### Step 4. Visual QA of every screen

At 1440×900 and 390×844, signed in where needed:

- Public: `/`, `/pricing`, `/login`, `/signup`, `/login/verify?email=...`,
  a 404, `/onboarding` (new account).
- Dashboard: overview, clients, a client, new client, a one-time project, a
  retainer project, a deliverable with notes, invoices (all filters), an open
  invoice, a paid invoice, messages, shop, site, work, a project, settings
  (and `#plan`, `#payments`).
- Portal: home, a deliverable (locked and unlocked), an invoice, a broken link.
- Admin: `/admin`.
- Templates unchanged: `/s/<slug>`, `/demo/timecode`, `/demo/contact-sheet`,
  `/demo/broadcast`, `/preview/timecode`.

Also check:

- Print emulation of a dashboard invoice and a portal invoice: black on
  white, no chrome.
- Reduced motion (emulate `prefers-reduced-motion: reduce`): nothing moves
  that does not need to, and nothing is hidden because an animation did not run.
- Keyboard only: tab through the palette, sidebar, a form and the review
  player; focus is always visible.
- No console errors and no `[glass]` warnings in development.
- Firefox or Safari if available: glass falls back to frosted and stays legible.

### Step 5. Adversarial review

Review the whole diff against `main` the way a strict senior reviewer would:

- Performance: one shared rAF ticker; no layout reads after writes in the
  same frame; loops pause off-screen; no new dependencies.
- Accessibility: AA contrast on every new colour pairing, labels, focus,
  `aria-current`, status not by colour alone.
- Reduced motion everywhere.
- Correctness: behaviour unchanged (step 3 diffs); money still formatted
  from paise with the existing helpers; no amount computed in the browser is
  ever sent to the server.
- The two glass rules (section 3.1).
- No em dashes, no hex colours in TSX except the Razorpay theme colour.

Fix what it finds, then rerun step 3.

### Step 6. Docs and screenshots

- `docs/PHASES.md`: add "Phase 14: Night (2026-10-05)" in the same style as
  Phase 13. Built: the landing page, dashboard shell and overview (PR #7), and
  every remaining screen (this PR). Decided: D-22 to D-24. Bugs: Chromium
  shifts `backdrop-filter: url()` by the element's ink overflow (an outer
  shadow moved the refraction and left an unfiltered band: fixed by casting
  shadows from siblings, with a development warning in `lib/glass/overflow.ts`);
  an ancestor's opacity or filter becomes the backdrop root (the marketing
  nav's fade moved onto the glass itself). Note how the screens were verified.
- Screenshots: `docs/screenshots/2026-10-05-night/` (desktop and phone of
  every screen, small PNGs or JPGs). Sample data in them must have no em dashes.
- `DESIGN.md` "Night": add anything new a later session needs (for example
  each group's stylesheet and prefix).

### Step 7. Make the PR ready

Push, wait for CI to go green, update the PR body with the final screenshots,
and mark it ready for review. Tell Priyanshu in his thread: what changed, the
preview link, and that it is waiting on him. **He merges it himself.**

### Step 8. Production checks after he merges

Vercel deploys `main` to https://dailies.priyanshurathod.com on its own.
Claude has no Vercel or DNS access, so Priyanshu confirms the deployment shows
"Ready" in Vercel. Then, on the live site:

1. Landing: scroll the whole page, try the cursor effects, try reduced motion.
2. Sign up and sign in by email code; password sign-in.
3. Every dashboard screen with real data, Ctrl K, and the phone tab bar on a
   real phone.
4. Portal: create a portal link, open it in a private window, review a video,
   leave a timecoded note, approve.
5. Payment, in Razorpay **test mode**: pay a test invoice from the portal and
   confirm the video unlocks and the invoice shows paid. The redesign only
   restyles the pay button, but the checkout must still open and complete.
   `npm run e2e` on the laptop runs the live end-to-end test as well.
6. Print an invoice from the dashboard and from the portal.
7. iPhone Safari: glass falls back to frosted, text stays legible.
8. Editor sites (`/s/<slug>`) look exactly as before.
9. The worker (`npm run worker` on the laptop) still watermarks a new upload.

If production breaks: in Vercel, open Deployments, pick the previous
deployment and choose "Promote to Production" (instant rollback; Priyanshu
does this), then fix forward with a new PR.

### Step 9. Wrap up

Resolve the thread once Priyanshu confirms, and add the outcome to project
memory (what shipped, anything he decided).

---

## 5. Gotchas found while building

- **Glass and ink overflow.** Chromium anchors `backdrop-filter: url()` at
  the top-left of the element's ink overflow. An outer box-shadow, an outline
  or a child sticking out shifts the refraction right and down and leaves an
  unfiltered band. Shadow reach is 1.5 × blur + spread − offset. Fix: no outer
  paint on refracting glass; shadows from siblings (`.cmdk-shade`,
  `.dash-bar-shade`).
- **Backdrop root.** Any ancestor with opacity below 1, a filter, clip-path,
  mask or blend mode, even during a transition, makes glass refract only that
  ancestor's content. Fade the glass element itself instead.
- **React compiler lint** (`react-hooks/immutability`): do not mutate
  render-scope variables or hook arguments inside closures defined during
  render; move such helpers to module scope (see `components/dash/lens.ts`).
- `npm run dev` also starts the worker; use `npm run dev:web` for UI work.
- The npm scripts read `.env.local` when it exists
  (`--env-file-if-exists`); cloud containers have none.

---

## 6. Open production items outside this redesign

From earlier threads; **not re-checked here**, so confirm each with Priyanshu
before acting.

- Rotate the credentials he pasted in chat earlier.
- Supabase Storage per-file upload limit is still the free plan's 50 MB
  (needs a paid plan).
- Editor subdomains (`name.dailies.priyanshurathod.com`) need wildcard DNS
  through Vercel nameservers; sites live at `/s/<slug>` until he decides.
- The worker runs on his laptop; PR #2 added a Dockerfile so it can move to
  Railway or Render.
- After the rename (PR #3): update `EMAIL_FROM` in Vercel and re-paste the
  Supabase email templates from `docs/email-templates/`.
- Remove `DATABASE_URL` from Vercel (only migrations need it).
- Razorpay webhooks: the platform webhook URL is
  `https://dailies.priyanshurathod.com/api/webhooks/razorpay/platform`; he
  asked to leave Razorpay testing for later.

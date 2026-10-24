@frontend/AGENTS.md

# Dailie: portfolio + client delivery SaaS for video editors

Product name "Dailie", chosen by Priyanshu (see docs/DECISIONS.md D-27; formerly "Dailies", and before that "Relay"). Read this file, then
`docs/PHASES.md` (build log), `docs/DECISIONS.md`, `ARCHITECTURE.md` and
`SECURITY.md` before changing anything. `PROJECT-SEED.md` is the original
scope conversation and is the source of truth for intent.

## What it is

Multi-tenant SaaS. Each editor (tenant) gets:

1. A portfolio site at `<slug>.<root domain>` (or a custom domain) built from a
   template: `frontend/templates/*`.
2. An admin dashboard: `frontend/app/dashboard/*`.
3. An optional shop for digital products.
4. The core: client delivery. Watermarked previews (burned in by ffmpeg),
   timestamped comments, versions, approval, invoices, Razorpay payment, and a
   full-quality unlock. Three client billing types (one-time, monthly
   retainer, open tab) all run on ONE rule, implemented in SQL:

   > A deliverable unlocks when its linked invoice is paid, or immediately on
   > approval if it falls under an active, already-paid retainer cycle.

Plus a platform-admin layer (`/admin`) and platform plan billing that is kept
completely separate from editors' client money.

## Layout

`frontend/` = Next.js app (routes, UI kit, templates, thin server helpers). `backend/` = business logic (`backend/src/*`, imported as `@backend/...`), the worker and the SQL migrations. Backend never imports frontend. See ARCHITECTURE.md → Code map.

## Finding code: use Graphify first

This repo is indexed in Graphify (repository `Priyanshurathod0210/editorshub`),
connected as the `Graphify` MCP connector. When it is available, ask the graph
before grepping or opening many files: `graphify_find` for where a symbol is
defined, `query_graph` or `graphify_rank_files` for "where is this handled",
`graphify_callers` / `graphify_callees` and `graphify_impact` before changing a
function, `graphify_tests_for` for the tests that cover it. Then open only the
files it points to. The graph is a snapshot of `main`, so check the lines
themselves before relying on them, and fall back to normal search when a
result is empty or the connector is missing.

## Stack

Next.js 16 (App Router; `proxy.ts` not middleware; async `params`/`cookies`) ·
Supabase (Postgres + RLS, Auth, Storage) · Razorpay (Orders + Subscriptions +
webhooks, plain REST) · Resend · ffmpeg via `ffmpeg-static` in a separate
worker process · Tailwind v4 for the platform UI only · Vitest + PGlite for tests.

## Commands

```
npm run dev        # web app on :3000 + worker (editor sites: http://<slug>.localhost:3000)
npm run dev:web    # web app only
npm run worker     # watermark + retainer-queue worker only
npm run db:push    # apply backend/supabase/migrations (asks nothing: get Priyanshu's OK first)
npm run e2e        # live end-to-end run against Supabase + Razorpay test mode
npm run seed:demo  # (re)create the demo studio; login in demo-account.local.json
npm test           # all tests (SQL state machine in PGlite, payments, watermark render)
npm run typecheck
node scripts/shots.mjs <url> <outDir>   # headless Chrome screenshots while scrolling (visual QA)
```

## Rules that must not be broken

- **Money is integer paise.** Convert only with `backend/src/domain/money.ts`.
- **Never trust an amount from the browser.** Checkout verification re-fetches
  the payment from Razorpay and compares with the invoice/order total
  (`backend/src/payments/verify.ts#verifyCheckout`). SQL `mark_invoice_paid` re-checks.
- **State transitions that involve money live in SQL** (`backend/supabase/migrations/0003_*`)
  as SECURITY DEFINER functions executable only by `service_role`. Do not set
  `unlocked_at`, invoice status, or cycle status from TypeScript directly.
- **RLS on every table.** Editors act through the RLS client (`createClient`);
  the service-role client (`createAdminClient`) is used only after the caller
  is authorised (editor session, portal token, or verified signature).
- **Clients never get a DB session.** Portal access = hashed, expiring token
  (`backend/src/delivery/portal.ts`). Every portal action re-resolves the token and scopes
  by `client_id`.
- **Secrets** live only in `.env.local` (gitignored). The service-role key and
  `APP_ENCRYPTION_KEY` are server-only. Editors' Razorpay secrets are AES-GCM
  encrypted in `editor_payment_accounts`, which has no RLS read policy at all.
- **Outside production, email only goes to `EMAIL_DEV_ALLOWLIST`.**
- New tables need: RLS enabled, an owner policy via `owns_editor()`,
  column-level grants, and an `admin_read` policy. Add a PGlite test.

## Design: two systems, on purpose

- Platform surfaces (marketing site, auth, dashboard, client portal, admin)
  follow the **Night** system in `DESIGN.md` (Priyanshu, 2026-10-05: near-black,
  white type, the record red as the only accent; Mona Sans expanded for display,
  Inter for UI, JetBrains Mono for numbers; liquid glass for floating chrome;
  depth icons lit by the cursor; hand-rolled scroll and cursor motion on the
  landing page, a minimal and professional dashboard). The design bar below
  applies to them too. Tokens are in `frontend/app/globals.css`; motion in
  `frontend/lib/motion`; glass in `frontend/lib/glass` + `components/glass`
  (read DESIGN.md's two glass rules before adding glass); brand marks in
  `frontend/components/wordmark.tsx` (Sundown mark = logo 1, Record-dot
  wordmark = logo 4).
- Editor portfolio templates follow the design bar below. They do NOT use the
  platform tokens, Inter, or Tailwind utility styling; each template has its own
  stylesheet, palette set and display faces (`frontend/templates/<name>/`).

### Design bar for portfolio templates (verbatim from Priyanshu)

Design bar for this project. Every editor's site built on this platform is a portfolio: it is a visual craftsperson's shopfront, and it will be judged instantly against every other editor's Instagram/ portfolio. Default AI-generated web design patterns are explicitly off-limits: no centered hero with a gradient blob behind a headline, no generic three-icon feature grid, no stock "trusted by" logo row, no Inter/system-font-and-indigo-500 look, no rounded-card-with-shadow component library aesthetic (shadcn-default, Tailwind-UI-default). If a layout would look at home on a random SaaS landing page, it is wrong for this product.

Instead: treat motion, typography, and layout as the actual product, the same way they are for innate-frames-site (hand-rolled animation/easing code, not a canned library preset; a bespoke hero, WebGL, canvas, or custom SVG animation, not a static image or stock video background; asymmetric, editorial layouts over centered grids; a small, deliberate color palette per template rather than a generic light/dark theme toggle). Every template offered on the platform should feel like a distinct, considered design system, not a reskin of the same Bootstrap-shaped layout with different colors, the templates are effectively the product's competitive moat.

Concretely, before shipping any page: does this look like it was designed by an actual editor/designer with a point of view, or does it look like eleven other AI-generated landing pages? If in doubt, look at reference points like Frame.io's marketing site, high-end videographer portfolios (real ones, e.g. on Cargo or Readymag), or Awwwards-featured portfolio sites, not generic SaaS templates, for what "considered" actually looks like. Motion should be purposeful and tied to scroll/interaction, not decorative fade-ins on every element. Typography should carry real hierarchy (a distinctive display face for headlines, not just a bigger weight of the body font). Whitespace and asymmetry should feel intentional, not like unfilled template slots.

### Adding a template

1. `frontend/templates/<key>/index.tsx` exporting `Home`, `Project`, `Frame`
   (see `frontend/templates/types.ts`), plus its own scoped CSS file.
2. Register palettes + display faces in `frontend/templates/registry.ts` and the
   module in `frontend/templates/index.ts`. Declare everything an editor may change
   (words, pictures, sections, colours) in `frontend/templates/<key>/settings.ts` and
   read it with `reader(site.settings)`; the dashboard draws its editor from that
   (`frontend/templates/settings.ts`, D-40).
3. Motion: use `frontend/templates/motion-utils.ts` (springs, easing,
   `visibleLoop`) and `Scrub` (scroll-linked `--p`). No animation libraries.
   Always honour `prefers-reduced-motion`, and pause loops off-screen.
4. Review it at `/demo/<key>` with `scripts/shots.mjs` before shipping, and
   against the bar above. New templates get a design review (DECISIONS D-12).

## How we work

- Work in phases. After each phase: tests + typecheck green, add a dated
  entry to `docs/PHASES.md` (built / decided / bugs), commit.
- Business, legal or money decisions with real stakes are asked, not
  assumed; defaults picked meanwhile go in `docs/DECISIONS.md`.
- Ask before anything irreversible or outside the machine: pushing to GitHub,
  deploying, running migrations on the live Supabase project, emailing anyone
  other than Priyanshu.
- Explain any git merge in plain words when one comes up.
- Verify payment/unlock changes end to end in Razorpay test mode (real test
  checkout, forged-signature rejection, expired links) before calling them done.

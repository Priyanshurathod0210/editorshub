# Build log

Dated entries, newest last. Each phase says what was built, decisions made, and bugs found.

## Phase 0 — Scaffold (2026-09-26)

- Next.js 16 (App Router, TypeScript, Tailwind v4) at the repo root. Next 16 renames
  `middleware.ts` to `proxy.ts` and makes `params`, `cookies()` and `headers()` async; the
  code follows that.
- Dependencies: `@supabase/supabase-js`, `@supabase/ssr`, `resend`, `zod`, `ffmpeg-static`
  (bundled ffmpeg binary with `drawtext`), and for tests `vitest`, `@electric-sql/pglite`, `tsx`.
- Secrets live only in `.env.local` (gitignored by the `.env*` rule). A random
  `APP_ENCRYPTION_KEY` was generated for encrypting editors' Razorpay secrets.

## Phase 1 — Schema, RLS and the unlock rule (2026-09-26)

- `supabase/migrations/0001_core.sql` — every table: editors (tenant), portfolio, clients,
  client access links, engagements, retainer cycles, deliverables, versions, comments,
  processing jobs, invoices, payments, shop, platform plans and subscriptions, audit log.
- `0002_rls.sql` — RLS forced on every table; `owns_editor()` tenant predicate; column-level
  grants so editors can edit content but cannot write money or status columns.
- `0003_delivery_billing_logic.sql` — the single unlock rule as service-role-only functions:
  `approve_deliverable`, `create_invoice`, `mark_invoice_paid`, `open_retainer_cycle`,
  `drain_retainer_queue`, `cancel_retainer`, `deliverable_download_allowed`, plus the
  watermark job queue functions.
- `0004_storage.sql` — four buckets; no storage policies for anon/authenticated (all access
  through server-minted signed URLs).
- Tests run every migration inside PGlite (in-process Postgres) with a small Supabase stub
  (`tests/db/supabase-stub.sql`). 26 tests cover all three billing types, amount mismatch,
  idempotent replays, soft/hard caps, rollover, dunning, both cancel modes, and tenant
  isolation. All pass.
- Not yet applied to the live Supabase project: waiting on the database password, and on
  Priyanshu's go-ahead to run migrations against it.

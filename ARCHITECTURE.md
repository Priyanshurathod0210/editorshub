# Architecture

## Topology

```
                         ┌───────────────────────────── Next.js app (Vercel or any Node host) ─────────────────────────────┐
 browser ── *.root ──►   │ proxy.ts ── host = <slug>.root / custom domain ──► rewrite to /s/<site>/…  (editor sites)        │
                         │          └─ host = root ── Supabase session refresh ──► /, /dashboard, /admin, /c/<token>, /api   │
                         │                                                                                                   │
                         │  Server components + server actions                   Route handlers                              │
                         │   dashboard (RLS client, as the editor)               /api/uploads/{sign,multipart} uploads       │
                         │   client portal (service role, scoped by token)       /api/pay/{order,verify,simulate}            │
                         │   editor sites (service role, published only)         /api/webhooks/razorpay/{editorId,platform}  │
                         │                                                       /api/media/<path>  public files (redirect)  │
                         │                                                       /api/shop/{order,verify}  /api/contact      │
                         │                                                       /c/<token>/download/<id>  /o/<token>        │
                         └───────────────┬───────────────────────────────┬──────────────────────────────┬───────────────────┘
                                         │                               │                              │
                              Supabase (Postgres + RLS,        Razorpay REST (editor's           Resend (email,
                              Auth)  ·  Backblaze B2 (files,   own keys / platform keys)          dev allow-list)
                              S3 API; browser uploads direct)
                                         ▲
                                         │ service role
                         ┌───────────────┴──────────────┐
                         │ worker (npm run worker)       │  claim_processing_job() → download master → ffmpeg
                         │ separate long-running process │  burn-in watermark → upload preview/poster → complete
                         └──────────────────────────────┘  claim_media_job() → portfolio video web copy + poster
                                                            + drain_all_retainer_queues() every minute
                                                            + cancel unfinished uploads daily
```

## Code map

```
dailie/
├─ frontend/                 Next.js app: every page, screen and HTTP endpoint
│  ├─ app/                   routes: marketing, auth, dashboard, client portal (c/), editor sites (s/),
│  │                         admin, demo gallery, api/ (payments, webhooks, uploads, shop, contact)
│  ├─ components/            platform UI kit (DESIGN.md): forms, review player, invoice view, mockups
│  ├─ templates/             portfolio templates (design bar): timecode/, contact-sheet/, broadcast/
│  ├─ server/                Next-specific server helpers: auth guards, Supabase SSR client, site loader
│  ├─ lib/                   small browser/client helpers
│  └─ proxy.ts               host routing (<slug>.root → /s/<slug>) + session refresh
├─ backend/                  business logic, no UI
│  ├─ src/
│  │  ├─ billing/            invoices, settlement, retainers, platform plans
│  │  ├─ payments/           Razorpay REST + signatures, checkout verification, webhooks
│  │  ├─ delivery/           client portal tokens, storage signing, ffmpeg watermark + web copies
│  │  ├─ storage/            file store: B2 (S3 API) or Supabase, presigned uploads (docs/STORAGE.md)
│  │  ├─ portfolio/          uploaded portfolio videos (queue, clean up)
│  │  ├─ shop/               shop fulfilment and download links
│  │  ├─ notifications/      email (Resend, dev allow-list) and event emails
│  │  ├─ security/           encryption, token hashing, rate limiting
│  │  ├─ domain/             money, tenant/host rules, consent text
│  │  ├─ db/                 service-role client, row types
│  │  └─ config/             environment access
│  ├─ worker/worker.ts       background worker (watermark renders, portfolio video copies, retainer queue)
│  └─ supabase/migrations/   0001 tables · 0002 RLS · 0003 unlock rule + money transitions · 0004 buckets · 0005 shop downloads · 0006 portfolio video jobs · 0007 payout details · 0008 feedback + errors · 0009 early access · 0010 admin team
├─ tests/                    db/ (SQL state machine + RLS in PGlite), unit/ (payments, crypto, routing, ffmpeg)
├─ scripts/                  dev runner, db push, live e2e, checkout test, demo seed, screenshots
└─ docs/                     build log, decisions
```

Frontend code imports backend code as `@backend/...`; backend code never imports the frontend.

## Data model (core)

```
editors 1─* clients 1─* engagements (billing_type: one_time | retainer | open_tab)
                              │
                              ├─* retainer_cycles (period, slots_allowed/used, status paid|…)
                              └─* deliverables (price_paise, status, unlocked_at, unlock_reason,
                                     │           retainer_cycle_id, awaiting_cycle)
                                     ├─* deliverable_versions (master_path, preview_path, processing)
                                     └─* comments (timestamp_seconds, version_id, author_type)
invoices 1─* invoice_items ─? deliverables        (an invoice covers 1..N deliverables)
payment_events (append-only evidence; unique (source, external_id) = webhook idempotency)
client_access_links (token_hash, token_enc, expires_at, revoked_at)
products 1─* orders (download_token_hash, expires, count/max)
plans 1─* editor_subscriptions   (platform billing, separate from all of the above)
audit_log
```

## The unlock rule, as flows

**Approve** (client, portal) → `approve_deliverable(deliverable, version)`:

- only the latest *ready* version can be approved;
- `one_time`: issues a 1-item invoice (or reuses an open one). Price 0 → unlocks now (`free`);
- `retainer`: if a paid cycle covers now and has a slot → consume slot, unlock (`retainer`).
  Else by policy: top-up `overage` invoice (soft cap), or `awaiting_cycle = true` (hard cap / unpaid month);
- `open_tab`: nothing; the editor later calls `create_invoice(kind=batch, items=[…])`.

**Pay** → `mark_invoice_paid(invoice, via, payment_id, amount)`: idempotent; rejects an amount
different from the invoice total; unlocks every deliverable on the invoice; a paid
`retainer_cycle` invoice opens a cycle.

**Retainer charged** (webhook `subscription.charged`) → `open_retainer_cycle(…, payment_ref)`:
idempotent by payment id; closes finished cycles; applies rollover; drains waiting approvals FIFO.

**Download** → `/c/<token>/download/<id>`: live token → belongs to client →
`deliverable_download_allowed()` re-derives the unlock from paid invoices / cycles →
60-second signed URL to the approved master → `download_events` row.

## Payments

- **Checkout (one-time, batch, overage, retainer-by-invoice, shop):** server creates a Razorpay
  Order for the DB amount, browser opens Standard Checkout, `/api/pay/verify` checks
  order id ↔ invoice, HMAC signature, then fetches the payment from Razorpay, captures if
  authorised, and requires `amount == invoice total` before settling.
- **Direct payment (beta default, no Razorpay):** when the editor has no gateway, an open invoice
  in the portal shows the editor's UPI ID (a `upi://pay` link and a QR with the amount, drawn by
  `backend/src/domain/qr.ts`), their own QR image if uploaded, and bank details
  (`editor_payout_details`, 0007). The client may leave an "I've paid" note
  (`invoices.client_reported_paid_at` / `client_payment_ref`, written only by the portal action);
  the editor then uses Mark as paid, which runs `mark_invoice_paid` as usual.
- **Webhooks:** HMAC over the raw body; `x-razorpay-event-id` recorded in `payment_events`
  for idempotency (released again if processing fails, so Razorpay's retry is processed).
  `payment.captured` / `order.paid` settle invoices/orders if checkout verification never
  arrived (closed tab); `subscription.*` drive retainer cycles and dunning.
- **Retainer autopay:** per-engagement Razorpay Plan + Subscription (`notes.kind="retainer"`).
- **Platform plans:** Razorpay Subscriptions on the platform account (`notes.kind="platform"`).

## Uploads and previews

Files live on Backblaze B2 (one private bucket, S3 API), or on Supabase Storage when B2 isn't
configured; `backend/src/storage` hides the difference. Full detail: `docs/STORAGE.md`.

Browser → `/api/uploads/sign` (ownership, plan, type/size, quota; server picks the path) →
a presigned PUT signed for the exact size, or for big files a multipart upload in signed,
size-locked parts that resumes after an interruption (`/api/uploads/multipart`; the server lists
the parts itself before completing) → `registerVersion` server action (records the size storage
reports) → `register_version()` queues a `processing_jobs` row. The worker claims jobs with `FOR UPDATE SKIP LOCKED` (so several
workers are safe), renders with bundled ffmpeg, uploads to `previews/<editor>/<deliverable>/<version>/`,
and completes the job (3 attempts, then `failed`; stale locks re-claimed after 30 minutes).

Portfolio videos: an uploaded original (private, `masters/<editor>/portfolio/`) is queued with
`queue_media_job()`; the worker claims it, makes a 1080p H.264 web copy and poster in
`public-assets/<editor>/work-video/<project>/`, and `complete_media_job()` points the project's
`video_url` at it (only if the editor hasn't uploaded something else meanwhile). The original
is then deleted. Public files are served by `/api/media/<path>`, a cached redirect to a signed
link, so stored URLs don't depend on the store.

## Multi-tenancy

- Isolation is enforced by Postgres RLS (`owns_editor(editor_id)`), not by app code alone.
  Tests in `tests/db/rls.test.ts` run queries as another editor and as anon.
- Every tenant table carries `editor_id`; foreign keys across tenants are rejected by
  policy checks (e.g. a deliverable's engagement must belong to the same editor and client).
- Sites: `<slug>.<NEXT_PUBLIC_ROOT_DOMAIN>` needs a wildcard DNS record (`*.root`) pointing at
  the app. Custom domains are matched on `editors.custom_domain` (Studio plan+); the host must
  also be added to the hosting provider (Vercel domains API), not automated yet.

## Early access

New accounts are gated while `EARLY_ACCESS` is on (the default). Migration `0009` adds
`early_access_requests` (one row per email: requested, approved or declined, and where it came
from) and `early_access_codes` (SHA-256 only, with a use limit and optional expiry).

- **Landing** (`components/landing/early-access.tsx`) → `requestEarlyAccess` → `request_early_access()`.
  "Get started" buttons lead there while the gate is on (`startCta()` in `components/marketing.tsx`).
- **Sign-up, password sign-in, code sign-in** (`app/(auth)/actions.ts`): before Supabase creates a
  user or sends an email, `early_access_status()` answers `account` (sign in normally), `approved`
  (go on to sign up) or anything else: the attempt is recorded and the person lands on
  `/early-access`, which takes a code (`redeem_early_access_code()`, atomic, counts uses) and sends
  them back to sign-up with that email. Code sign-in always uses `shouldCreateUser: false`.
- **Database backstop**: a `BEFORE INSERT` trigger on `auth.users` refuses an email that isn't
  approved, so the public anon key can't be used to sign up around the app. With
  `EARLY_ACCESS=off` the sign-up action approves the email itself first (source `open sign-up`).
  Users created by scripts or in the Supabase dashboard need `approve_early_access_email()` first.
- **Admin** (`/admin/early-access`): requests with approve and decline, approve an email directly,
  create codes (shown once), disable codes. Audited; approving sends no email.

## Admin console

`/admin` opens for members of `platform_team` (migration `0010`) with a current authenticator code
(TOTP, RFC 6238, `backend/src/security/totp.ts`). The gate is `requireAdmin()` in
`frontend/server/admin.ts`, called by every admin page and server action:

- **Set-up** (`/admin/enroll`): the page draws a 20-byte secret, shows it as a QR code
  (`otpauth://`, drawn by `backend/src/domain/qr.ts`) and as text, and seals it (AES-GCM, bound to
  the user, 30 minutes) in a hidden field. Once a code matches, `enroll_platform_member()` stores
  the secret AES-GCM encrypted with eight recovery codes as SHA-256. With no owner yet, the
  `ADMIN_OWNER_EMAIL` account, or one already flagged `is_platform_admin`, becomes the owner.
- **Each opening** (`/admin/unlock`): `platform_unlock_attempt()` counts the try first (five in a
  row lock the member for 15 minutes), the code is checked with ±1 step, and
  `platform_unlock_success()` refuses a step at or below the last one used. Then a signed
  session cookie (`backend/src/security/admin-unlock.ts`: HMAC under a key derived from
  `APP_ENCRYPTION_KEY`, httpOnly, Secure, SameSite=Strict, Path=/admin, no Max-Age) holds the user
  id, unlock time and last use. `proxy.ts` renews "last use"; the server refuses it after 15 idle
  minutes, after 8 hours, or when it predates `sessions_after` (moved by Lock and by a reset).
- **Team** (`/admin/team`): the owner adds members by the email of an existing account, removes
  them and resets their authenticator; others only see the list. A trigger keeps
  `profiles.is_platform_admin` equal to membership, so the `admin_read` policies follow the team.
  All of it is written to `audit_log` (`admin.unlock`, `admin.unlock_failed`, `admin.lockout`,
  `admin.enroll`, `admin.lock`, `admin.team_*`).

## Deployment (not done yet: needs Priyanshu's go-ahead)

1. Supabase: run migrations `0001` to `0010` (`npm run db:push`),
   set Auth Site URL + redirect URLs, configure SMTP (Resend) for auth emails.
2. Web: Vercel (or any Node host). Set env vars from `.env.local` with production values;
   `NEXT_PUBLIC_ROOT_DOMAIN` = the real root domain; wildcard domain on the project.
3. Worker: a small VM/container running `npm ci && npm run worker` with the same env.
4. Razorpay: platform webhook → `/api/webhooks/razorpay/platform`; each editor adds
   `/api/webhooks/razorpay/<their editor id>` in their own dashboard (shown in Settings).

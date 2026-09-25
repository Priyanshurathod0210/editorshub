# Architecture

## Topology

```
                         ┌───────────────────────────── Next.js app (Vercel or any Node host) ─────────────────────────────┐
 browser ── *.root ──►   │ proxy.ts ── host = <slug>.root / custom domain ──► rewrite to /s/<site>/…  (editor sites)        │
                         │          └─ host = root ── Supabase session refresh ──► /, /dashboard, /admin, /c/<token>, /api   │
                         │                                                                                                   │
                         │  Server components + server actions                   Route handlers                              │
                         │   dashboard (RLS client, as the editor)               /api/uploads/sign   signed upload URLs      │
                         │   client portal (service role, scoped by token)       /api/pay/{order,verify,simulate}            │
                         │   editor sites (service role, published only)         /api/webhooks/razorpay/{editorId,platform}  │
                         │                                                       /api/shop/{order,verify}  /api/contact      │
                         │                                                       /c/<token>/download/<id>  /o/<token>        │
                         └───────────────┬───────────────────────────────┬──────────────────────────────┬───────────────────┘
                                         │                               │                              │
                              Supabase (Postgres + RLS,        Razorpay REST (editor's           Resend (email,
                              Auth, Storage buckets)           own keys / platform keys)          dev allow-list)
                                         ▲
                                         │ service role
                         ┌───────────────┴──────────────┐
                         │ worker (npm run worker)       │  claim_processing_job() → download master → ffmpeg
                         │ separate long-running process │  burn-in watermark → upload preview/poster → complete
                         └──────────────────────────────┘  + drain_all_retainer_queues() every minute
```

## Code map

| Path | What |
|---|---|
| `supabase/migrations/0001_core.sql` | All tables. Money in paise. |
| `supabase/migrations/0002_rls.sql` | RLS (forced), `owns_editor()`, column grants, triggers (profile/trial on signup). |
| `supabase/migrations/0003_delivery_billing_logic.sql` | The unlock rule and every money/state transition (service-role only). |
| `supabase/migrations/0004_storage.sql` | Buckets: `masters`, `previews`, `shop-files` (private), `public-assets` (public). |
| `supabase/migrations/0005_shop_downloads.sql` | Atomic, capped shop downloads. |
| `src/proxy.ts` | Host routing + session refresh + optimistic auth redirect. |
| `src/lib/*` | `auth` (session, plan gating), `portal` (client tokens), `billing` (SQL ↔ email/Razorpay glue), `payments` (checkout verification), `razorpay` (REST + signatures), `webhooks`, `shop`, `storage`, `watermark` (ffmpeg), `email`/`notify`, `crypto`, `money`, `tenant`, `site`. |
| `src/app/dashboard/*` | Editor admin: overview, clients, projects (engagements), deliverables, invoices, site, work, shop, messages, settings. |
| `src/app/c/[token]/*` | Client portal: all projects, review page, invoices + checkout, downloads. |
| `src/app/s/[site]/*` | Public editor sites (rendered by the chosen template). |
| `src/app/admin` | Platform admin. |
| `src/templates/*` | Portfolio templates, shared motion utilities, demo data. |
| `scripts/worker.ts` | Watermark worker. |
| `tests/db` | SQL state machine + RLS in PGlite. `tests/unit` payments, crypto, tenant, watermark render. |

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
- **Webhooks:** HMAC over the raw body; `x-razorpay-event-id` recorded in `payment_events`
  for idempotency (released again if processing fails, so Razorpay's retry is processed).
  `payment.captured` / `order.paid` settle invoices/orders if checkout verification never
  arrived (closed tab); `subscription.*` drive retainer cycles and dunning.
- **Retainer autopay:** per-engagement Razorpay Plan + Subscription (`notes.kind="retainer"`).
- **Platform plans:** Razorpay Subscriptions on the platform account (`notes.kind="platform"`).

## Uploads and previews

Browser → `/api/uploads/sign` (ownership, plan, type/size) → one-shot signed upload URL →
direct upload to Storage → `registerVersion` server action → `register_version()` queues a
`processing_jobs` row. The worker claims jobs with `FOR UPDATE SKIP LOCKED` (so several
workers are safe), renders with bundled ffmpeg, uploads to `previews/<editor>/<deliverable>/<version>/`,
and completes the job (3 attempts, then `failed`; stale locks re-claimed after 30 minutes).

## Multi-tenancy

- Isolation is enforced by Postgres RLS (`owns_editor(editor_id)`), not by app code alone.
  Tests in `tests/db/rls.test.ts` run queries as another editor and as anon.
- Every tenant table carries `editor_id`; foreign keys across tenants are rejected by
  policy checks (e.g. a deliverable's engagement must belong to the same editor and client).
- Sites: `<slug>.<NEXT_PUBLIC_ROOT_DOMAIN>` needs a wildcard DNS record (`*.root`) pointing at
  the app. Custom domains are matched on `editors.custom_domain` (Studio plan+); the host must
  also be added to the hosting provider (Vercel domains API) — not automated yet.

## Deployment (not done yet — needs Priyanshu's go-ahead)

1. Supabase: run migrations `0001`–`0005` (`npx supabase db push --db-url "$DATABASE_URL"`),
   set Auth Site URL + redirect URLs, configure SMTP (Resend) for auth emails.
2. Web: Vercel (or any Node host). Set env vars from `.env.local` with production values;
   `NEXT_PUBLIC_ROOT_DOMAIN` = the real root domain; wildcard domain on the project.
3. Worker: a small VM/container running `npm ci && npm run worker` with the same env.
4. Razorpay: platform webhook → `/api/webhooks/razorpay/platform`; each editor adds
   `/api/webhooks/razorpay/<their editor id>` in their own dashboard (shown in Settings).

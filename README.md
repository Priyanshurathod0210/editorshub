# Dailie

Portfolio sites and client delivery for video editors: watermarked review links,
frame-accurate notes, invoices, Razorpay payments, and full-quality files that unlock
only when the work is paid for. Multi-tenant, built on Next.js 16 + Supabase.

Code layout: `frontend/` is the Next.js app (everything you see), `backend/` holds the business logic, the worker and the database migrations. See ARCHITECTURE.md → Code map.

Start with `CLAUDE.md` (rules + design bar), then `ARCHITECTURE.md`, `SECURITY.md`,
`docs/DECISIONS.md` and `docs/PHASES.md`.

## Requirements

- Node 20+ (built on Node 24), npm 10+
- A Supabase project
- Razorpay account (test mode keys to start)
- Resend account with a verified sending domain
- Google Chrome (only for `scripts/shots.mjs` visual checks)

`ffmpeg` is bundled via `ffmpeg-static`; set `FFMPEG_PATH` to use a system build instead.
The Linux `ffmpeg-static` build has no `drawtext` filter, so on Linux (CI, a worker server)
install the system package (`apt-get install ffmpeg`); the worker picks it up automatically.
The watermark needs a bold TTF; it finds Arial/Segoe (Windows), DejaVu (Linux) or Arial
(macOS), or set `WATERMARK_FONT=/path/to/font.ttf`.

## Setup

```bash
npm install
# allow the two install scripts npm asks about (ffmpeg binary, esbuild):
npm approve-scripts ffmpeg-static esbuild unrs-resolver && npm rebuild
cp .env.example .env.local      # then fill it in (see below)
```

### Environment (`.env.local`, never committed)

| Var | What |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase project URL + anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | Server only. Bypasses RLS. |
| `DATABASE_URL` | Postgres connection (pooler) for running migrations |
| `RESEND_API_KEY`, `EMAIL_FROM` | Email. `EMAIL_FROM` must be on a Resend-verified domain. |
| `EMAIL_DEV_ALLOWLIST` | Comma list. Outside production, mail only goes to these addresses. |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` | The **platform** account (plan billing; also the test fallback for editors in dev). |
| `NEXT_PUBLIC_APP_URL` | e.g. `http://localhost:3000` |
| `NEXT_PUBLIC_ROOT_DOMAIN` | Editor sites live at `<slug>.<this>`. Dev: `localhost:3000`. |
| `APP_ENCRYPTION_KEY` | 32 random bytes, base64. Encrypts editors' Razorpay secrets and stored link tokens. `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"` |
| `PAYMENTS_SIMULATOR` | `1` enables the dev-only "Simulate payment" button. Ignored in production. |
| `EARLY_ACCESS` | Early access gate for new accounts (migration 0009). On when unset; `off` opens sign-up. Requests and codes are managed at `/admin/early-access`. |
| `ADMIN_OWNER_EMAIL` | The account that may set up the admin console as its owner (migration 0010), while no owner exists. An account already flagged `is_platform_admin` may too. Ignored once the owner is set up. |
| `S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | File storage on Backblaze B2. Without them, files stay on Supabase Storage. Setup: `docs/STORAGE.md`. |

### Database

Migrations are plain SQL in `backend/supabase/migrations`, applied in order:

```bash
npm run db:push            # add -- --dry-run to preview
# or paste 0001 → 0006 into the Supabase SQL editor, in order
```

Then in the Supabase dashboard:

- **Auth → URL configuration:** Site URL = `NEXT_PUBLIC_APP_URL`; add `<app url>/auth/callback` to redirect URLs.
- **Auth → SMTP:** use Resend (`smtp.resend.com`, port 465, user `resend`, password = Resend API key) so confirmation emails aren't rate-limited.
- **Admin console** (migration 0010): set `ADMIN_OWNER_EMAIL` to your account's email, sign in, open
  `/admin`, scan the QR code with Microsoft or Google Authenticator, type a code, save the recovery
  codes. Each later opening asks for a code. Add the team at `/admin/team` (they need a Dailie
  account first). Lost the phone and the recovery codes? In the SQL editor,
  `delete from platform_team where role = 'owner';` and set up again with `ADMIN_OWNER_EMAIL`.

### Razorpay

- Platform account webhook → `<app url>/api/webhooks/razorpay/platform`, events `subscription.*`.
- Each editor connects their own keys in **Settings → Payments** and adds the webhook URL shown
  there with events `payment.captured, order.paid, subscription.charged, subscription.pending,
  subscription.halted, subscription.cancelled, subscription.completed`.
- Test cards/UPI: see Razorpay's test-mode docs (e.g. UPI `success@razorpay`).

## Run

```bash
npm run dev       # site on http://localhost:3000 + the background worker, one terminal
npm run dev:web   # just the site
npm run worker    # just the worker (watermark renders, portfolio video, retainer queue)
```

- Marketing site: `/` · pricing `/pricing` · sample template sites: `/demo/timecode`, `/demo/contact-sheet`, `/demo/broadcast`
- Sign up → onboarding → dashboard. Your site: `http://<slug>.localhost:3000` (Chrome resolves `*.localhost`), or `/s/<slug>`.
- Client portal: create a client, then "Create link" on the client page.
- Platform admin: `/admin` (team members with an authenticator code; see Database above)

## Test

```bash
npm test          # 48 tests: SQL state machine + RLS in PGlite, payments, crypto, routing, ffmpeg render
npm run typecheck
node scripts/shots.mjs http://localhost:3000/demo/timecode ./shots   # visual check while scrolling
```

The live end-to-end run (real Supabase, Razorpay test checkout, forged signature, expired link)
is `scripts/e2e.ts`: see `docs/PHASES.md` for the latest result.

## Deploy

The web app runs on Vercel at https://dailie.si (auto-deploys from `main`). Editor sites are served at `<slug>.dailie.si`; the old address dailies.priyanshurathod.com redirects there until it is retired.
See ARCHITECTURE.md → Deployment.

The worker can't run on Vercel. Run it on any always-on host from `worker.Dockerfile`
with these env vars: `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY`,
`EMAIL_FROM`, `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_ROOT_DOMAIN`, `APP_ENCRYPTION_KEY` and the
`S3_*` storage variables. For now it runs on demand on Modal (`infra/modal_worker.py`); later on an
Oracle Cloud Always Free server set up by `scripts/server/`. Steps for both in `docs/WORKER.md`.
Scripts read `.env.local` when it exists and the process environment otherwise.

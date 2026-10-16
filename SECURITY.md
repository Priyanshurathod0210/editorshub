# Security

What protects what, and what is still on the to-do list. Real money moves
through this product, so every item here has a test or a code pointer.

## Assets

1. Editors' full-quality masters (the thing clients pay for).
2. Money: invoices, retainer cycles, shop orders.
3. Tenant data (clients, notes, invoices): must never cross editors.
4. Secrets: Supabase service-role key, editors' Razorpay secrets, `APP_ENCRYPTION_KEY`.

## Controls

### Tenant isolation
- RLS enabled on every table (`0002_rls.sql`); API roles never own tables. Policies use
  `owns_editor(editor_id)`; admins get read-only `admin_read` policies.
- `anon` has no table privileges except `SELECT`, and RLS only exposes published,
  unsuspended editors' public rows.
- Column-level grants: editors cannot write `unlocked_at`, `status`, invoice rows,
  cycles, `is_platform_admin`, `suspended`, or plan state even on their own rows.
- Tested: `tests/db/rls.test.ts` (cross-tenant read/write, forged inserts,
  privilege escalation, secret table access, anon visibility, reserved slugs).

### Money
- All transitions are `SECURITY DEFINER` SQL functions executable only by `service_role`
  (`0003`). Terminal states enforced by triggers (paid/void invoices; frozen totals and prices).
- Checkout verification (`backend/src/payments/verify.ts`): order id must match the invoice's stored order;
  HMAC-SHA256(order_id|payment_id) with constant-time compare; payment re-fetched from
  Razorpay; must be `captured` (captured by us if `authorized`), INR, and equal to the DB amount.
  `mark_invoice_paid` independently rejects amount mismatches.
- Idempotency: invoice/order payment ids are unique; cycles are unique per payment ref;
  webhook event ids are unique in `payment_events`; replays return "already paid".
- Webhooks: HMAC over the exact raw body with the account's webhook secret. Wrong/missing
  signature → 401.
- Tested: `tests/unit/payments.test.ts` (forged signature, swapped order, partial amount,
  failed payment, missing order, capture path), `tests/db/unlock-rule.test.ts` (mismatch,
  replays, voids, caps, dunning, cancellation).

### Files
- Files live in one **private** Backblaze B2 bucket (or private Supabase buckets when B2 isn't
  configured). Nothing is publicly listable or readable; every read is a short-lived signed link
  minted by the server after its own checks. The B2 key is server-only.
- Uploads go straight from the browser to storage after `/api/uploads/sign` checks ownership,
  plan, MIME, size and quota and picks the path (`<editor>/<deliverable>/<uuid>.<ext>`). Each
  presigned PUT, and each part of a multipart upload, is signed for its exact `Content-Length`,
  so a browser can't store more than it was approved (and charged quota) for. Multipart uploads
  are named by an HMAC-signed ticket bound to the editor and expiring after 7 days; the server
  lists the stored parts itself and checks every size before completing. `registerVersion`
  refuses any path outside the deliverable's prefix and records the size storage reports.
- `/api/media/<path>` serves only the public folders (avatars, thumbnails, covers, portfolio
  video web copies), by redirect to a signed link on the storage host, never our origin.
  Masters, previews, shop files and portfolio originals can't be reached through it.
- Portfolio video originals are queued only by `queue_media_job()` (service role), which
  re-checks that the path sits in the editor's own `portfolio/` folder; editors can read their
  `media_jobs` rows and write none.
- Previews are watermarked in the pixels (ffmpeg), at most 1080 on the short side, with one
  moving line (the editor's own text, or their studio name) and a timecode burn. Screen recording can't be prevented by anyone; the watermark makes it useless.
- Masters are only ever served by `/c/<token>/download/<id>`, which re-checks the token, the
  client, and `deliverable_download_allowed()` (re-derived from paid invoices / cycles), then
  redirects to a 60-second signed URL. Every download is logged.

### Client access
- Portal tokens: 32 random bytes (base64url), stored as SHA-256 (+ AES-GCM copy so the editor
  can re-share). Expiry (default 90 days) and revocation are checked on every request; issuing
  a new link revokes older ones. Portal pages send `Referrer-Policy: no-referrer` and `noindex`.
- Every portal server action re-resolves the token and scopes queries by `client_id` + `editor_id`.
- Open-tab projects are hidden until the client accepts the waiver.

### Secrets
- `.env.local` only (gitignored by `.env*`). Never `NEXT_PUBLIC_` for secrets.
  `import "server-only"` guards every module that reads them.
- Editors' Razorpay secrets: AES-256-GCM with `APP_ENCRYPTION_KEY`; table has no read policy.
- **The keys pasted in chat must be rotated before launch** (Supabase anon + service role,
  Resend). Priyanshu has said he will.

### Abuse
- Contact form + shop checkout: per-IP rate limit (in-memory; per instance), honeypot field,
  zod validation, length limits.
- Emails: outside production only `EMAIL_DEV_ALLOWLIST` recipients receive mail.
- Payment simulator only when `NODE_ENV !== "production"` **and** `PAYMENTS_SIMULATOR=1`.
- Auth: Supabase Auth (password + magic link). `next` redirects are restricted to same-site paths.

### Early access (migration 0009)
- New accounts need an approved email or a redeemed code. Checked in the server actions before
  Supabase creates a user or sends an email, and again by a `BEFORE INSERT` trigger on
  `auth.users`, so calling Supabase Auth with the public anon key can't skip it. Existing
  accounts (platform admins included) are never affected. Code sign-in never creates users.
- Both tables: RLS on, `admin_read` only, no API writes; the functions are service_role only.
  Codes are stored as the SHA-256 of the canonical code (10 characters, about 50 bits), and the
  hash column isn't readable through the API, not even by admins. Redemption locks the code row
  and counts uses atomically; one answer covers unknown, disabled, expired and used-up codes.
- Abuse: the landing form has a honeypot and a per-IP limit; blocked sign-ins are recorded at
  most 10 per IP per 10 minutes; code tries are limited per IP and per email.
- Trade-off: the early access screen tells someone that an address has no account (the owner
  asked for this screen). Sign-in for existing accounts answers exactly as before.
- Tested: `tests/db/early-access.test.ts`, `tests/unit/early-access.test.ts`.

### Admin console (migration 0010)
- Only `platform_team` members open `/admin`, and each opening needs a current code from their
  authenticator app (TOTP, HMAC-SHA1, 6 digits, 30 s, ±1 step, constant-time compare). A step at or
  below the last one used is refused, so a seen code can't be replayed. Every admin page and
  server action re-checks membership and the unlock cookie (`requireAdmin`), not just the layout.
- Attempts are counted in the database before the check, so parallel guesses can't race past the
  limit: five in a row lock that member for 15 minutes. Recovery codes (8, shown once, SHA-256
  only) count against the same limit and work once each.
- Unlock cookie: HMAC-SHA256 under a key derived from `APP_ENCRYPTION_KEY`, bound to the user id,
  httpOnly, Secure, SameSite=Strict, Path=/admin, no Max-Age; refused after 15 idle minutes, 8 hours,
  or a Lock or reset (`sessions_after`).
- The TOTP secret is AES-256-GCM encrypted; no API role can read it, the recovery hashes or the
  counters, or write the table at all (column grants, `admin_read` on safe columns only). Team
  changes are `service_role` functions that re-check the owner. `profiles.is_platform_admin`
  follows membership by trigger; the first owner's enrolment clears any other stray flag.
- Owner bootstrap: only while no owner exists, only the `ADMIN_OWNER_EMAIL` account or an account
  already flagged admin. Audited: unlocks, failures, lockouts, enrolments, Lock, team changes.
- Trade-off: the lock is per member, so someone with a member's Dailie session could lock them out
  for 15 minutes at a time (not in). Recovery for a lost phone and lost codes is by SQL.
- Tested: `tests/db/admin-team.test.ts`, `tests/unit/admin-totp.test.ts` (RFC 6238 and 4226 vectors).

## Known gaps / to do before launch

- Rate limiter is in-memory: use Redis/Upstash when running more than one instance.
- CSP ships as **Report-Only** (frontend/next.config.ts) alongside enforced nosniff, frame, referrer and permissions headers; switch it to enforcing once real traffic shows no violations.
- Custom domains now require a DNS TXT proof (_dailie.<domain> = dailie-verify=<token>; the pre-rename _dailies record is still accepted) before they attach (backend/src/domain/custom-domain.ts).
- Masters and shop files upload with resumable TUS (6 MB chunks, retry, resume). The Supabase project's global file-size limit (50 MB on the free plan) must be raised in the dashboard for real masters.
- Malware scanning of shop files is not implemented.
- Legal pages (terms, privacy, refunds and cancellation, shipping and delivery, contact) are written for launch under Priyanshu as an individual operator; update them when Dailie becomes a registered company.

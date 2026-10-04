# Supabase Auth email templates (6-digit code)

Paste these into Supabase → Authentication → Emails → Templates. Both use `{{ .Token }}`
(the 6-digit code), so Supabase sends a code instead of a link.

| Supabase template | File | Subject |
|---|---|---|
| **Magic Link** (used for "Email me a code" on sign-in) | `sign-in-code.html` | `Your Dailies sign-in code: {{ .Token }}` |
| **Confirm signup** (sent after creating an account) | `confirm-signup-code.html` | `Confirm your email for Dailies: {{ .Token }}` |

Settings that must match the copy in the emails:

- Authentication → Providers → Email → **Email OTP Length = 6**.
- Authentication → Providers → Email → **Email OTP Expiration = 600** seconds (the emails say 10 minutes).

The app verifies codes in `frontend/app/(auth)/actions.ts` (`verifyOtp` with type `email` for
sign-in and `signup` for new accounts).

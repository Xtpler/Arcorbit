# Arcorbit Launch Checklist

## Status (updated 2026-12-22)

**Done (in repo):**
- Brand/domain normalized to Arcorbit / `arcorbit.dev`; old-domain references removed except `supabase/rename.sql` (intentional DB migration).
- CSP in `public/_headers` allows Turnstile (`challenges.cloudflare.com`) and Cloudflare Web Analytics beacon (`static.cloudflareinsights.com` script-src, `cloudflareinsights.com` connect-src). If Web Analytics is not used, remove the beacon or disable it in Cloudflare.
- Public Edge Function auth fixed for anonymous visitors: `supabase/functions/_shared/auth.ts` treats anon/publishable/`role=anon` bearer as anonymous and falls back to anonymous when `getUser()` fails (public forms remain protected by Turnstile + rate limiting). Applied to `save-idea-submission` and `submit-project-request`.
- `.env` ignored; `.env.example` contains placeholders/test Turnstile site key only. No secrets committed.
- `npm run build` / `npm run lint` / encoding check pass locally (lint has 5 pre-existing warnings).

**Left (manual / environment):**
- Supabase CLI was not authenticated in this shell; deploy Edge Functions to project `ptczizyxxstjwtvkcatg` from an authenticated terminal: `verify-turnstile`, `submit-project-request`, `save-idea-submission`, `submit-contact-message`, `submit-privacy-request` (and `notify-owner` if used). Use `--use-api` if Docker is unavailable.
- Confirm Supabase Edge Function secret `TURNSTILE_SECRET_KEY` is set (server-side Turnstile verification). Confirm `ALLOWED_ORIGINS` includes `https://arcorbit.dev,https://www.arcorbit.dev` (+ localhost for dev).
- Confirm hosting env has `VITE_SITE_URL=https://arcorbit.dev`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_TURNSTILE_SITE_KEY`.
- Apply/verify `supabase/setup.sql` (and any required SQL) on the production Supabase project.
- Run smoke tests on production: Idea Gate, `/start`, `/contact`, privacy request, portal login (success + Turnstile fail + rate limit + offline), admin contact/messages/errors.

## 1) Frontend environment variables (`.env` / Vercel project env)

Set these in `.env` locally and in the hosting provider (Vercel) for Production/Preview as needed.

| Variable | Required | Purpose | Notes |
|---|---:|---|---|
| `VITE_SUPABASE_URL` | Yes | Supabase project URL used by the browser client. | Public value. Example: `https://<project-ref>.supabase.co`. |
| `VITE_SUPABASE_ANON_KEY` | Yes | Supabase anon (publishable) key used by the browser client. | Public key only; protected by RLS. Never use service_role here. |
| `VITE_TURNSTILE_SITE_KEY` | Yes | Cloudflare Turnstile site key for Idea Gate, `/start`, `/contact`, privacy request, and portal auth. | Public site key. Missing key shows a friendly config message and blocks protected submissions. |
| `VITE_SITE_URL` | Yes | Canonical site origin used for SEO/canonical URLs. | Use `https://arcorbit.dev` in production. |

Do not put any secret in `VITE_*` variables (they are bundled into client code).

## 2) Supabase Edge Function secrets (Supabase Dashboard → Edge Functions → Secrets)

These are server-only secrets. Never expose them to the browser.

| Secret | Required | Purpose |
|---|---:|---|
| `TURNSTILE_SECRET_KEY` | Yes | Cloudflare Turnstile secret key used to verify tokens server-side. |
| `ALLOWED_ORIGINS` | Yes | Comma-separated allowed browser origins for Edge Functions (CORS/origin check). |
| `SUPABASE_URL` | Yes | Supabase project URL for Edge Functions. |
| `SUPABASE_ANON_KEY` | Yes | Supabase anon key for auth/user verification in Edge Functions. |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes | Service-role key for server-side inserts/rate-limit checks/notifications. Keep secret. |
| `OWNER_NOTIFICATION_WEBHOOK_URL` | Optional | Owner notification webhook endpoint (if owner notifications are enabled). |
| `OWNER_NOTIFICATION_WEBHOOK_SECRET` | Optional | Shared secret sent as `x-arcorbit-secret` to the owner webhook (required when webhook URL is set). |
| `OWNER_NOTIFICATION_EMAIL` | Optional | Owner notification email recipient (Resend). |
| `OWNER_NOTIFICATION_FROM` | Optional | Sender address for Resend owner notifications. |
| `RESEND_API_KEY` | Optional | Resend API key for owner email notifications. |

Recommended `ALLOWED_ORIGINS` value:

```text
https://arcorbit.dev,https://www.arcorbit.dev,http://localhost:5173
```

(Adjust to the real deployed domains/preview domains you use.)

## 3) Supabase SQL / schema to apply

Run the idempotent SQL in `supabase/setup.sql` in the Supabase SQL editor (safe to re-run). It includes:
- project request / idea submission / privacy request / contact message tables and constraints
- RLS policies (anon insert where intended, admin read/manage)
- `project_requests.consultation` and `portfolio_items.is_real_client_work`
- rate-limit RPC and tables
- notification/error-log support

## 4) Edge Functions to deploy

Deploy these public functions (all have `verify_jwt = false` in `supabase/config.toml`):
- `verify-turnstile`
- `submit-project-request`
- `save-idea-submission`
- `submit-contact-message`
- `submit-privacy-request`
- `notify-owner` (only if owner notifications are used)

## 5) Cloudflare Turnstile

- Create a Turnstile widget for the production domain(s) and localhost (if needed).
- Put the **site key** in `VITE_TURNSTILE_SITE_KEY`.
- Put the **secret key** in Supabase secret `TURNSTILE_SECRET_KEY`.
- Ensure CSP allows `https://challenges.cloudflare.com` (already configured in `vercel.json` and `public/_headers`).

## 6) Operational checks before launch

- Submit test: Idea Gate, `/start`, `/contact`, privacy request (success + validation + Turnstile fail + offline + rate limit).
- Confirm `error_logs` receives client errors and admin Errors tab shows them.
- Confirm admin receives contact messages (`/admin` → Contact messages) and project requests.
- Confirm no secrets in tracked files; `.env` is ignored; only `.env.example` is committed.
- Run: `npm run build`, `npm run lint`, `npx tsc --noEmit`, `npm audit --omit=dev`.

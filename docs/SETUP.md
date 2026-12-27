# Arcorbit setup

## 1. Create and configure the Supabase project

1. Create a Supabase project and keep its project URL, anon/publishable key, and database password available.
2. Open **SQL Editor** and run these files in order:
   1. `supabase/setup.sql` creates the schema, base policies, buckets, realtime configuration, and initial bilingual data.
   2. `supabase/security.sql` forces row-level security, tightens grants, adds audit logging, installs insert-rate guards, and schedules hourly cleanup with `pg_cron`.
   3. `supabase/blog-seed.sql` adds the blog metadata columns and upserts the bilingual articles.
   4. `supabase/errors-notifications.sql` installs error logging, notification policies, database triggers, and related cleanup jobs.
   5. `supabase/admin-upgrade.sql` adds the admin workspace tables, columns, policies, and realtime publications (`request_notes`, `request_quotes`, `request_status_history`, `client_notes`, `notification_preferences`, `notification_deliveries`, and related fields). It is idempotent and is also mirrored at the end of `supabase/setup.sql`.
   6. For an existing installation, run `supabase/rename.sql` to update the stored brand, contact, and blog author values.
3. In **Authentication → URL Configuration**, set the site URL to `https://arcorbit.dev` and add `https://arcorbit.dev/**`, `http://localhost:5173/**`, `http://localhost:5180/**`, and the required callback routes.
4. If enabling Google sign-in, configure the provider credentials in **Authentication → Sign In / Providers** and add the callback URL shown by Supabase to the provider configuration.
5. Configure Cloudflare Turnstile for the `arcorbit.dev` hostname in the Supabase Auth CAPTCHA settings and set its site key and secret as described below. For local development, create a separate local Turnstile widget/site key in the Cloudflare dashboard and add `localhost` (plus `127.0.0.1` if you use it) to that widget's hostnames; Cloudflare's documented testing site key `1x00000000000000000000AA` works with any hostname on localhost. If `localhost` is missing from the widget hostnames, the local login form shows the hint "Add localhost to the Turnstile hostnames".
6. To grant an administrator, follow the commented email example in `supabase/make-admin.sql` after that user has signed up.

## 2. Configure local environment

1. Copy `.env.example` to `.env`.
2. Set `VITE_SUPABASE_URL` to the project URL and `VITE_SUPABASE_ANON_KEY` to its anon/publishable key.
3. Set `VITE_SITE_URL` to `https://arcorbit.dev`. It is used to generate canonical URLs, structured data, `sitemap.xml`, and the sitemap line in `robots.txt`.
4. Set `VITE_TURNSTILE_SITE_KEY` to the public Turnstile site key. For localhost, use the local testing site key whose Cloudflare widget includes `localhost` in its hostnames (see step 1.5). The Turnstile secret must not use a `VITE_` prefix.
5. Install dependencies with `npm install`, then start the app with `npm run dev`.

The Supabase service-role key must never be added to `.env` or exposed to the browser. The project-request Edge Function requires it only as a server-side secret.

Optional owner alerts use the `notify-owner` Edge Function. There are no secret values in this document or in browser code; configure these names only as Supabase Function secrets:

- Notification channels: in-app notifications need no external secret. Telegram needs `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID`. The owner webhook needs `OWNER_WEBHOOK_URL`. Email needs `RESEND_API_KEY` and `OWNER_EMAIL`.
- Admin health and test notifications: `admin-health` reports only booleans, model names, and timestamps (never secret values). `admin-test-notification` and `notify-owner` use `SUPABASE_SERVICE_ROLE_KEY`, `ALLOWED_ORIGINS`, `TURNSTILE_SECRET_KEY`, `GEMINI_API_KEY`, and `GEMINI_MODEL` where applicable. Each channel must also be enabled in **Admin → Settings → Notifications** (`notification_channels`), and per-admin preferences (sound off by default, browser alerts, channel toggles) live in **Admin → Notifications**.
- Failed or skipped delivery attempts are recorded in `notification_deliveries` with channel, status, reason/error code, and time; external channel failures never block visitors.

Required deployment environment values:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`
- `VITE_TURNSTILE_SITE_KEY`
- `VITE_SITE_URL`

Required Supabase Function secrets:

- `SUPABASE_SERVICE_ROLE_KEY`
- `TURNSTILE_SECRET_KEY`
- `ALLOWED_ORIGINS`
- `GEMINI_API_KEY` (server-side preview generation only)
- `GEMINI_MODEL` (server-side preview generation only, optional fallback `GEMINI_MODEL_FALLBACKS`)
- `TELEGRAM_BOT_TOKEN` (optional, Telegram channel)
- `TELEGRAM_CHAT_ID` (optional, Telegram channel)
- `OWNER_WEBHOOK_URL` (optional, owner webhook channel)
- `RESEND_API_KEY` (optional, email channel)
- `OWNER_EMAIL` (optional, email channel)

The public `/start` wizard saves drafts in the browser and submits completed briefs through `submit-project-request`; the Idea Gate uses `save-idea-submission`. Both and `verify-turnstile` must be deployed before enabling the public forms.

## 3. Deploy the request Edge Function

Install and authenticate the Supabase CLI, then link the local project:

```sh
supabase login
supabase link --project-ref YOUR_PROJECT_REF
supabase secrets set SUPABASE_SERVICE_ROLE_KEY=YOUR_SERVICE_ROLE_KEY TURNSTILE_SECRET_KEY=YOUR_TURNSTILE_SECRET ALLOWED_ORIGINS=https://arcorbit.dev,https://www.arcorbit.dev,http://localhost:5173
supabase functions deploy submit-project-request
supabase functions deploy save-idea-submission
supabase functions deploy notify-owner
supabase functions deploy admin-test-notification
supabase functions deploy verify-turnstile
supabase functions deploy admin-health
```

The functions also use the Supabase-provided `SUPABASE_URL` and `SUPABASE_ANON_KEY`. `ALLOWED_ORIGINS` must be exactly `https://arcorbit.dev,https://www.arcorbit.dev,http://localhost:5173` (exact comma-separated origins, no spaces, no trailing slash). Keep the service-role key and Turnstile secret in Supabase function secrets only.

`GEMINI_API_KEY` and `GEMINI_MODEL` must live only in Supabase Edge Function secrets — never in `.env`, browser build variables, source files, or client-side configuration. Deploy the preview functions with the same `ALLOWED_ORIGINS` value:

```sh
supabase secrets set GEMINI_API_KEY=YOUR_GEMINI_KEY GEMINI_MODEL=YOUR_MODEL
supabase functions deploy project-builder
```

## 4. Build and deploy the site

Cloudflare Worker name: `arcorbit` (domain: `arcorbit.dev`).

Set `VITE_SITE_URL=https://arcorbit.dev`, `VITE_SUPABASE_URL`, and `VITE_SUPABASE_ANON_KEY` in the hosting provider's build environment, then run:

```sh
npm run build
```

Deploy the generated `dist/` directory and configure the host to serve `index.html` for unknown application routes. The `public/_headers` file uses the static-header format supported by Netlify and Cloudflare Pages; adapt it to the equivalent headers setting if using another host. The Content Security Policy allows the Supabase API, storage, and realtime endpoints, and allows inline styles because motion components set styles at runtime.

`npm run build` generates the sitemap and robots file. If `VITE_SITE_URL` is unset, the build uses `https://arcorbit.dev`.

Before launch, verify the `hello@arcorbit.dev` contact in `public/.well-known/security.txt` and set `VITE_SITE_URL` to the canonical production origin.

Configure a permanent 301 redirect from the former domain to the matching path and query on `https://arcorbit.dev`. This redirect is configured in Cloudflare, not in this repository.

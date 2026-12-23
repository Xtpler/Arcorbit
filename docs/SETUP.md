# Arcorbit setup

## 1. Create and configure the Supabase project

1. Create a Supabase project and keep its project URL, anon/publishable key, and database password available.
2. Open **SQL Editor** and run these files in order:
   1. `supabase/setup.sql` creates the schema, base policies, buckets, realtime configuration, and initial bilingual data.
   2. `supabase/security.sql` forces row-level security, tightens grants, adds audit logging, installs insert-rate guards, and schedules hourly cleanup with `pg_cron`.
   3. `supabase/blog-seed.sql` adds the blog metadata columns and upserts the bilingual articles.
   4. `supabase/errors-notifications.sql` installs error logging, notification policies, database triggers, and related cleanup jobs.
   5. For an existing installation, run `supabase/rename.sql` to update the stored brand, contact, and blog author values.
3. In **Authentication → URL Configuration**, set the site URL to `https://arcorbit.dev` and add `https://arcorbit.dev/**`, `http://localhost:5173/**`, `http://localhost:5180/**`, and the required callback routes.
4. If enabling Google sign-in, configure the provider credentials in **Authentication → Sign In / Providers** and add the callback URL shown by Supabase to the provider configuration.
5. Configure Cloudflare Turnstile for the `arcorbit.dev` hostname in the Supabase Auth CAPTCHA settings and set its site key and secret as described below.
6. To grant an administrator, follow the commented email example in `supabase/make-admin.sql` after that user has signed up.

## 2. Configure local environment

1. Copy `.env.example` to `.env`.
2. Set `VITE_SUPABASE_URL` to the project URL and `VITE_SUPABASE_ANON_KEY` to its anon/publishable key.
3. Set `VITE_SITE_URL` to `https://arcorbit.dev`. It is used to generate canonical URLs, structured data, `sitemap.xml`, and the sitemap line in `robots.txt`.
4. Set `VITE_TURNSTILE_SITE_KEY` to the public Turnstile site key. The Turnstile secret must not use a `VITE_` prefix.
5. Install dependencies with `npm install`, then start the app with `npm run dev`.

The Supabase service-role key must never be added to `.env` or exposed to the browser. The project-request Edge Function requires it only as a server-side secret.

Optional owner alerts use the `notify-owner` Edge Function. Configure `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID` as Supabase Function secrets. Email notifications and requester confirmations are sent only when `RESEND_API_KEY`, `OWNER_EMAIL`, and the email channel setting are configured.

Required deployment environment values:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`
- `VITE_TURNSTILE_SITE_KEY`
- `VITE_SITE_URL`

Required Supabase Function secrets:

- `SUPABASE_SERVICE_ROLE_KEY`
- `TURNSTILE_SECRET_KEY`
- `ALLOWED_ORIGINS`
- `TELEGRAM_BOT_TOKEN` (optional)
- `TELEGRAM_CHAT_ID` (optional)
- `RESEND_API_KEY` (optional)
- `OWNER_EMAIL` (optional)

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
supabase functions deploy verify-turnstile
```

The functions also use the Supabase-provided `SUPABASE_URL` and `SUPABASE_ANON_KEY`. `ALLOWED_ORIGINS` must contain the exact comma-separated application origins (scheme and port included, no trailing slash): `https://arcorbit.dev` and `https://www.arcorbit.dev` (plus `http://localhost:5173` for development). Keep the service-role key and Turnstile secret in Supabase function secrets only.

## 4. Build and deploy the site

Cloudflare Worker name: `arcorbit` (domain: `arcorbit.dev`).

Set `VITE_SITE_URL=https://arcorbit.dev`, `VITE_SUPABASE_URL`, and `VITE_SUPABASE_ANON_KEY` in the hosting provider's build environment, then run:

```sh
npm run build
```

Deploy the generated `dist/` directory and configure the host to serve `index.html` for unknown application routes. The `public/_headers` file uses the static-header format supported by Netlify and Cloudflare Pages; adapt it to the equivalent headers setting if using another host. The Content Security Policy allows the Supabase API, storage, and realtime endpoints, and allows inline styles because motion components set styles at runtime.

`npm run build` generates the sitemap and robots file. If `VITE_SITE_URL` is unset, the build uses `https://arcorbit.dev`.

Before launch, verify the `contact@arcorbit.dev` contact in `public/.well-known/security.txt` and set `VITE_SITE_URL` to the canonical production origin.

Configure a permanent 301 redirect from the former domain to the matching path and query on `https://arcorbit.dev`. This redirect is configured in Cloudflare, not in this repository.

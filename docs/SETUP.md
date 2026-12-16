# Quantum Gate setup

## 1. Create and configure the Supabase project

1. Create a Supabase project and keep its project URL, anon/publishable key, and database password available.
2. Open **SQL Editor** and run these files in order:
   1. `supabase/setup.sql` creates the schema, base policies, buckets, realtime configuration, and initial bilingual data.
   2. `supabase/security.sql` forces row-level security, tightens grants, adds audit logging, installs insert-rate guards, and schedules hourly cleanup with `pg_cron`.
   3. `supabase/blog-seed.sql` adds the blog metadata columns and upserts the bilingual articles.
3. In **Authentication → URL Configuration**, set the site URL to your deployed origin and add the local and deployed callback URLs. For local development, use `http://localhost:5173/**`; add the same origin and callback routes used by your deployed app.
4. If enabling Google sign-in, configure the provider credentials in **Authentication → Sign In / Providers** and add the callback URL shown by Supabase to the provider configuration.
5. Configure Cloudflare Turnstile in the Supabase Auth CAPTCHA settings and set its site key and secret as described below.
6. To grant an administrator, follow the commented email example in `supabase/make-admin.sql` after that user has signed up.

## 2. Configure local environment

1. Copy `.env.example` to `.env`.
2. Set `VITE_SUPABASE_URL` to the project URL and `VITE_SUPABASE_ANON_KEY` to its anon/publishable key.
3. Set `VITE_SITE_URL` to the public site origin (for example, `https://your-domain.example`). It is used to generate canonical URLs, structured data, `sitemap.xml`, and the sitemap line in `robots.txt`.
4. Set `VITE_TURNSTILE_SITE_KEY` to the public Turnstile site key. The Turnstile secret must not use a `VITE_` prefix.
5. Install dependencies with `npm install`, then start the app with `npm run dev`.

The Supabase service-role key must never be added to `.env` or exposed to the browser. The project-request Edge Function requires it only as a server-side secret.

Required deployment environment values:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`
- `VITE_TURNSTILE_SITE_KEY`
- `VITE_SITE_URL`

Required Supabase Function secrets:

- `SUPABASE_SERVICE_ROLE_KEY`
- `TURNSTILE_SECRET_KEY`
- `ALLOWED_ORIGINS`

The public `/start` wizard saves drafts in the browser and submits completed briefs through `submit-project-request`; the Idea Gate uses `save-idea-submission`. Both and `verify-turnstile` must be deployed before enabling the public forms.

## 3. Deploy the request Edge Function

Install and authenticate the Supabase CLI, then link the local project:

```sh
supabase login
supabase link --project-ref YOUR_PROJECT_REF
supabase secrets set SUPABASE_SERVICE_ROLE_KEY=YOUR_SERVICE_ROLE_KEY TURNSTILE_SECRET_KEY=YOUR_TURNSTILE_SECRET ALLOWED_ORIGINS=https://your-domain.example,http://localhost:5173
supabase functions deploy submit-project-request
supabase functions deploy save-idea-submission
supabase functions deploy verify-turnstile
```

The functions also use the Supabase-provided `SUPABASE_URL` and `SUPABASE_ANON_KEY`. `ALLOWED_ORIGINS` must contain the exact comma-separated application origins (scheme and port included, no trailing slash). Keep the service-role key and Turnstile secret in Supabase function secrets only.

## 4. Build and deploy the site

Set `VITE_SITE_URL`, `VITE_SUPABASE_URL`, and `VITE_SUPABASE_ANON_KEY` in the hosting provider's build environment, then run:

```sh
npm run build
```

Deploy the generated `dist/` directory and configure the host to serve `index.html` for unknown application routes. The `public/_headers` file uses the static-header format supported by Netlify and Cloudflare Pages; adapt it to the equivalent headers setting if using another host. The Content Security Policy allows the Supabase API, storage, and realtime endpoints, and allows inline styles because motion components set styles at runtime.

`npm run build` generates the sitemap and robots file. If `VITE_SITE_URL` is unset, it writes a visible `your-site-domain.example` placeholder: set the variable and rebuild before deployment.

Before launch, replace the `your-domain.example` contact in `public/.well-known/security.txt` with an address monitored by your team, and set `VITE_SITE_URL` to the canonical production origin.

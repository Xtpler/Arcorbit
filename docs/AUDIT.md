# Arcorbit — Read-Only Audit

**Date:** 2026-12-23
**Branch:** `audit` (created from `main` at `e6a0d9d`)
**Scope:** read-only inspection of routes, auth/roles, admin, database/RLS, Edge Functions, idea gate/preview, environment variable **names**, free-tier limits, and a recommended order for a Gemini-powered idea-analysis ("Vision") feature.

**Read-only guarantees for this audit:**
- No existing files were modified. Only this `docs/AUDIT.md` file was created.
- No SQL was executed and nothing was deployed.
- No secret values were read or printed. Environment variables are listed by name only.
- No build was run (it rewrites `public/sitemap.xml`).

---

## 1. Executive summary

Arcorbit is a React 19 + Vite SPA backed by Supabase (Postgres + RLS, Auth, Storage, Realtime, Edge Functions). It has a public marketing site, a six-step `/start` project brief, a Turnstile-protected idea gate that saves ideas and shows a category-based preview, and separate client portal and admin areas.

Most important findings:

1. **Three tables referenced by code/SQL have no `create table` or RLS definition in the repository:** `contact_messages`, `privacy_requests`, and `error_logs`. Contact/privacy Edge Functions and the admin Contact/Errors screens assume they exist. Verify against the live project before launch and add a migration.
2. **Client error reporting is local-only.** `logClientError` writes to `localStorage` (`arcorbit-error-log`), not to `error_logs`, despite the `error_logs` policies/triggers in `supabase/errors-notifications.sql`.
3. **`idea_submissions` has no admin screen.** In-app "new idea" notifications link to `/admin?section=leads`, but Leads only queries `project_requests`.
4. **Idea clarification answers are not persisted.** `IdeaClarify` resolves the category locally and only changes the preview/start link; the saved `idea_submissions` row keeps the original idea and `template = null`.
5. **Documentation drift:** `docs/LAUNCH-CHECKLIST.md` lists obsolete `OWNER_NOTIFICATION_*` env names and says six public functions have `verify_jwt = false`, while `supabase/config.toml` lists four (the other two rely on default JWT verification). `docs/SETUP.md` omits deploy commands for `submit-contact-message` and `submit-privacy-request`.
6. **Biggest free-tier operational risk:** Supabase Free projects pause after one week of inactivity, and Free has no automatic backups and only one day of log retention. For a low-traffic site, the pause and backup gaps matter more than raw quotas.
7. The existing local idea matcher is already behind an async provider seam (`IdeaCategoryMatcher` / `resolveIdeaCategory`), so a Gemini feature can be added without replacing the taxonomy or breaking the fallback path.

---

## 2. Current routes

Routes are declared in `src/App.tsx`. All pages are lazy-loaded and wrapped in `RuntimeNotices`, `CopyDeterrent`, `ScrollToTop`, a route error boundary, and `Suspense`.

### Public layout

| Route | Page | Notes |
| --- | --- | --- |
| `/` | `HomePage` | Includes the idea gate/preview. |
| `/services` | `ServicesPage` | Public. |
| `/portfolio` | `PortfolioPage` | Public listing. |
| `/portfolio/:slug` | `PortfolioPage` | Public detail handling. |
| `/process` | `ProcessPage` | Public. |
| `/start` | `StartPage` | Project intake brief; also used inside the portal with `portalMode`. Supports `?idea=` prefill. |
| `/pricing` | `LegacyStartRedirect` | Redirects to `/start`, preserving search and hash. |
| `/about` | `AboutPage` | Public. |
| `/blog` | `BlogPage` | Public. |
| `/blog/:slug` | `BlogPage` | Public detail handling. |
| `/contact` | `ContactPage` | Public contact form. |
| `/start-project` | `LegacyStartRedirect` | Redirects to `/start`. |
| `/privacy` | `LegalPage document="privacy"` | Public. |
| `/terms` | `LegalPage document="terms"` | Public. |
| `/sitemap` | `SitemapPage` | Public. |
| `/403` | `StatusPage status="403"` | Public status page. |
| `/500` | `StatusPage status="500"` | Public status page. |
| `/maintenance` | `StatusPage status="maintenance"` | Public status page. |
| `*` | `NotFoundPage` | Public 404. |

### Outside the public layout

| Route | Guard | Page / behavior |
| --- | --- | --- |
| `/portal/login` | None | `PortalLoginPage`; sign in, sign up, and reset modes. |
| `/admin/login` | None | Same page with `adminOnly`; sign-in only (signup, forgot password, and Google OAuth hidden). |
| `/portal/reset-password` | Requires an authenticated recovery session in-page | `PortalResetPasswordPage`; sets a new password. |
| `/admin` | `RequireAdmin` | `AdminPage`; sections selected with `?section=`. |
| `/portal` | `RequireAuth` | `PortalDashboardPage`; client projects and notifications. |
| `/portal/projects/:projectId` | `RequireAuth` | `PortalProjectPage`; milestones, messages, files. |
| `/portal/new-request` | `RequireAuth` | `PortalNewRequestPage`; renders `StartPage` in `portalMode`. |

Deployment headers: `vercel.json` adds SPA rewrites plus CSP, HSTS, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, COOP, and `X-Robots-Tag: noindex` for `/admin` and `/portal`. `wrangler.jsonc` also configures a Cloudflare Worker static-assets deployment from `./dist` with SPA fallback. Only one hosting target should be treated as canonical.

---

## 3. Auth and roles

### Auth methods

- **Email + password** sign-in and sign-up via Supabase Auth (`supabase.auth.signInWithPassword`, `signUp`).
- **Google OAuth** via `supabase.auth.signInWithOAuth({ provider: 'google' })`; requires a successful `verify-turnstile` call first. Hidden on the admin login.
- **Password reset** via `supabase.auth.resetPasswordForEmail` with redirect to `${origin}/portal/reset-password`; requires Turnstile. Hidden on the admin login.
- **Password update** in `PortalResetPasswordPage` via `supabase.auth.updateUser({ password })`; new password is 10–128 characters with confirmation and a strength meter.
- **Turnstile** is required for login, signup, and reset. Signup requires a name (2–120 characters); email max 254 characters.
- Client-side abuse friction: 3-second minimum wait and a 30-second `sessionStorage` throttle (`arcorbit-auth-last-submit`), plus a honeypot field. Supabase Auth provides the server-side enforcement.
- Safe return-path validation is applied before navigating after login.

### Roles and session lifetime

- Database enum `app_role` has exactly two values: `admin`, `client`.
- On `auth.users` insert, trigger `on_auth_user_created` → `handle_new_user()` inserts a `profiles` row and a `user_roles` row with role `client` (`on conflict do nothing`). A second trigger syncs profile email/name on auth user updates.
- There is no UI or RPC to promote users. Admin role is granted manually with `supabase/make-admin.sql` (commented instructions).
- `src/hooks/auth-provider.tsx` wraps the Supabase session with `onAuthStateChange` and `getSession`.
- `RequireAuth` (`src/components/portal/require-auth.tsx`) redirects unauthenticated users to `/portal/login` and stores the intended path in router state.
- `RequireAdmin` (`src/components/admin/require-admin.tsx`) calls the `has_role(_user_id, 'admin')` RPC with TanStack Query (`staleTime: 30s`):
  - no user → `/admin/login` with `state.from = '/admin'`
  - RPC error → error content state
  - result not `true` → `/403`
- Both guards enforce a 30-minute inactivity timeout (`useSessionInactivity`): warning around 29 minutes, activity events reset the timer, and timeout signs out and navigates to the relevant login page.
- The guards are UX only. Row Level Security and function grants are the real enforcement boundary.
- Admin MFA is recommended in `docs/SECURITY.md` but is not enforced in code.

---

## 4. Admin features

Admin navigation is in `src/pages/admin.tsx`; each section maps to `?section=<id>`.

| Section | Component | What it does |
| --- | --- | --- |
| `overview` | `AdminOverview` | Counts leads (`project_requests`), clients (`profiles`), projects, and messages; CSS bars by lead status. |
| `leads` | `LeadsManager` | Reads **`project_requests` only**. Shows idea/contact and JSON brief fields (`scope`, `tech_choice`, `timeline`, `details`), budget/service, expected users/stage, and attachment download via a signed URL. Updates `status` (`new`, `contacted`, `in_progress`, `closed`), `quote` (≤1000), and upserts `project_request_notes` (one note per request, ≤3000). |
| `clients` | `ClientsManager` | Lists `profiles`; updates `full_name`. Does not manage roles. |
| `projects` | `ProjectsManager` | Create projects for a client, update title/description/status (`planning`, `in_progress`, `review`, `completed`, `on_hold`), add/manage milestones (title, description, due date, sort, complete toggle), upload project files to private `project-files` under `${client_id}/${project_id}/${uuid}.${ext}` (≤10 MB; pdf/png/jpg/jpeg/webp/zip), insert `project_files`, download via signed URL, and send client notifications through `admin_create_client_notification`. |
| `messages` | `MessagesManager` | Select a project, view `messages`, and send admin messages (`sender_id = user.id`). |
| `contact_messages` | `ContactMessagesManager` | Reads `contact_messages`. **Table DDL/RLS is not in the repo SQL.** |
| `errors` | `ErrorsManager` | Reads/updates `error_logs` and toggles `resolved`. **Table DDL is not in the repo SQL; client code does not insert into it.** |
| `services` | `AdminContentManager` | Bilingual CRUD (upsert/delete), publish toggle, image upload. |
| `portfolio_items` | `AdminContentManager` | Same CRUD pattern; UI/types also use `is_real_client_work`. |
| `blog_posts` | `AdminContentManager` | Bilingual CRUD, publish toggle, image upload, reading time/category/cover fields. |
| `testimonials` | `AdminContentManager` | Bilingual CRUD, publish toggle. |
| `settings` | `SettingsManager` | Generic `site_settings` key/value JSON CRUD; maintenance flag (`maintenance_mode`); notification channel toggles in `notification_channels` (`in_app`, `telegram`, `email`, `sound`); structured `social_links` editor (`instagram`, `linkedin`, `whatsapp`, `telegram` as `{ url, enabled }`); contact email settings. |

Other admin-relevant behavior:

- `src/components/notifications/notification-bell.tsx` reads up to 30 notifications for `recipient_id = auth.uid()`, subscribes to Realtime notifications, and for admins also subscribes to inserts on `project_requests`, `messages`, and `idea_submissions`. Optional sound uses Web Audio; channel flags gate in-app/sound display.
- `notify-owner` (Edge Function) handles external Telegram/email alerts for new submissions.
- Missing admin surfaces: `idea_submissions` management, `privacy_requests` handling, `audit_log` viewing, user role management, and an AI review/queue (no AI exists yet).

---

## 5. Tables, RLS, storage, realtime

SQL sources: `supabase/setup.sql` (full idempotent setup), `supabase/migrations/20260702000000_initial_schema.sql`, `20261215000000_project_brief.sql`, `20261223000000_social_links_shape.sql`, `supabase/security.sql`, `supabase/errors-notifications.sql`, `supabase/blog-seed.sql`, `supabase/rename.sql`, `supabase/make-admin.sql`. `setup.sql` is the canonical full setup; the initial migration has drifted from it (for example, security hardening lives in `security.sql`).

### Public content and settings

| Table | Purpose | RLS / grants (effective) |
| --- | --- | --- |
| `services` | Service catalog (bilingual, features, technologies, timeline) | `select` for public/anon/authenticated where `is_published`; admin `for all`. |
| `portfolio_items` | Portfolio entries (bilingual, image URL, project URL, category) | Same published-select + admin-all pattern. |
| `packages` | Legacy package tiers | Still has published-select + admin-all policies, though pricing/package tiers were removed from the product and seeds were deleted in the project-brief migration. |
| `testimonials` | Bilingual testimonials | Published-select + admin-all. |
| `blog_posts` | Bilingual posts plus excerpt/content/image/reading time/category/author/cover seed | Published-select + admin-all. |
| `site_settings` | Site configuration as JSONB key/value | `select` using `true` for everyone; admin `for all`. **Everything here is public read; never store secrets.** |

### Identity and access

| Table | Purpose | RLS / grants (effective) |
| --- | --- | --- |
| `profiles` | User name/email/avatar; keyed to `auth.users` | Users select/update own row (`id = auth.uid()`); admins all. Created/updated by auth triggers. |
| `user_roles` | Role assignments (`app_role`) | Users select own rows; admins all. Default `client` inserted by trigger; no direct write grant for clients. |
| `audit_log` | Admin change audit trail (`table_name`, `action`, `record_id`, `actor_id`, `changed_at`) | Forced RLS; admin `select` only; no write grants. `audit_admin_change()` security-definer trigger writes when `auth.uid()` is an admin. Applied as after insert/update/delete triggers to 16 audited tables. |

### Submissions, rate limits, and leads

| Table | Purpose | RLS / grants (effective) |
| --- | --- | --- |
| `project_requests` | Full project brief: contact fields, `service`, `features`, `budget`, `scope`/`tech_choice`/`timeline`/`details` JSONB, `quote`, `idea`, `message`, `status`, rate-limit hashes, optional attachment path, optional user id | Users select own rows (`user_id = auth.uid()`); admins all. Anon/auth insert policies were dropped in `security.sql`; inserts go through the service-role Edge Function. |
| `idea_submissions` | Gate submissions: `idea` (1–140 chars), `template` (allowlisted category id or null), `user_id`, `rate_limit_ip_hash`, `status` (`new` by default) | Users select own rows; admins all. Direct insert revoked; service-role Edge Function writes. |
| `project_request_notes` | Admin-only notes per project request | Admin `for all`; `request_id` unique; cascade delete with request. |
| `project_request_rate_limits` | Per-IP-hash window counter for submission RPC | Forced RLS; all privileges revoked from public/anon/auth/service_role; accessed only by `consume_project_request_rate_limit` (execute granted to `service_role` only). |
| `error_log_rate_limits` | Per-IP-hash window counter for runtime error reports | Forced RLS; all revoked; maintained by `limit_error_log_rate()` trigger. |
| `error_logs` | Runtime error reports with `ref_code`, route, message, UA, `resolved` | **No `create table` in repo SQL.** Policies exist for anon/auth bounded insert, admin select/update; rate-limit trigger (20/hour per IP hash) and 90-day `pg_cron` cleanup are in `errors-notifications.sql`. |
| `contact_messages` | Contact form submissions (`name`, `contact`, `subject`, `message`) | **No `create table`, RLS, or grant SQL in repo.** Inserted by service-role `submit-contact-message`; read by admin UI. |
| `privacy_requests` | Privacy/data requests (`name`, `email`, `request_type`, `details`) | **No `create table`, RLS, or grant SQL in repo.** Inserted by service-role `submit-privacy-request`; no admin UI. |

Additional submission protections:

- `security.sql` installs `enforce_submission_rate_limit()` triggers on inserts into `project_requests` and `idea_submissions`. They require `rate_limit_ip_hash`, use advisory locks, limit project requests to 5 per email hash per hour, and limit combined project requests + idea submissions to fewer than 5 per IP hash per hour.
- `consume_project_request_rate_limit(_ip_hash)` is a security-definer RPC (service-role execute only) that allows 5 requests per one-hour window per IP hash and deletes rows older than 2 days.
- `pg_cron` job `qg-project-request-rate-limit-cleanup` runs hourly and deletes rate-limit rows older than 2 days.

### Client projects and portal

| Table | Purpose | RLS / grants (effective) |
| --- | --- | --- |
| `projects` | Client projects (`client_id` → `auth.users`, title, description, status) | Clients select own (`client_id = auth.uid()`); admins all. |
| `project_milestones` | Per-project milestones, due dates, completion | Clients select if they own the parent project; admins all. |
| `project_files` | Metadata for uploaded project files (path, name, uploader) | Clients select/insert only for owned projects and `user_id = auth.uid()`; admins all. |
| `messages` | Project chat messages (1–5000 chars) | Clients select/insert only for owned projects with `sender_id = auth.uid()`; admins all. |

### Notifications

| Table | Purpose | RLS / grants (effective) |
| --- | --- | --- |
| `notifications` | In-app notifications; later extended with `recipient_id`, `type`, bilingual title, safe `link` (must start with `/` and not `//`) | Final policies in `errors-notifications.sql`: own `select`/`update` via `recipient_id = auth.uid()`; admin manage policy dropped; authenticated granted select/update only. Inserts come from triggers, `enqueue_admin_notification`, and `admin_create_client_notification`. |

Notification triggers in `errors-notifications.sql`:

- New `project_requests` → admins (`new_request`, link `/admin?section=leads`).
- New `idea_submissions` → admins (`new_idea`, link `/admin?section=leads`).
- New `messages` → client (`new_message`) when sender is admin, or admins (`new_message`, link `/admin?section=messages`) otherwise.
- New `profiles` → admins (`new_client`, link `/admin?section=clients`).
- Project `status` update → owning client (`project_update`, link `/portal/projects/<id>`).
- Milestone `completed_at` update → owning client (`milestone_completed`).
- New `error_logs` → admins on spike (≥5 reports in 10 minutes, deduped for 15 minutes).
- `notification_channel_enabled(_channel)` gates channels via `site_settings.notification_channels`.
- `admin_create_client_notification` RPC is granted to authenticated; validates admin, target client role, safe project link, and title/body lengths.

### Storage

From `setup.sql`:

| Bucket | Visibility | Limit / types | Policies |
| --- | --- | --- | --- |
| `portfolio` | Public | 10 MB; `image/png`, `image/jpeg`, `image/webp`, `image/svg+xml` | Public select; admin manage. |
| `project-files` | Private | 10 MB; `application/pdf`, `image/png`, `image/jpeg`, `image/webp`, `application/zip`, `application/x-zip-compressed` | Authenticated users manage own folder (`foldername[1] = auth.uid()`); admins manage all. |
| `avatars` | Public | 10 MB; png/jpeg/webp | Public select; authenticated users manage own folder; admins manage all. |

### Realtime

Added to `supabase_realtime`: `messages`, `projects` (`setup.sql`); `notifications`, `project_requests`, `idea_submissions`, `project_milestones` (`errors-notifications.sql`).

---

## 6. Edge Functions

All under `supabase/functions/`. Public functions require an `Origin` allowlist from `ALLOWED_ORIGINS` (must be non-empty and contain no empty entries; otherwise 503) and use service-role keys only server-side.

| Function | JWT config | Validation and anti-abuse | Writes / side effects |
| --- | --- | --- | --- |
| `verify-turnstile` | Not listed in `config.toml` → default JWT verification (browser invokes through Supabase client with anon key). | Origin allowlist; POST only; token 1–4096; calls Cloudflare `siteverify` with `TURNSTILE_SECRET_KEY` and remote IP. | Returns `{ success: true }` or 400/503. |
| `submit-project-request` | `verify_jwt = false` | Origin allowlist; `GET` issues a signed HMAC `formTicket` (`issuedAt.nonce.signature`, accepted age 3 seconds–30 minutes); `POST` multipart with max body 10 MB + 64 KB; Turnstile verification; ticket verification; IP hash + email hash rate limit RPC; optional user from bearer token (detects anon token). | Optionally uploads attachment to `project-files`; inserts `project_requests` with service role; removes uploaded file if insert fails; schedules `notify-owner`; returns a reference. |
| `save-idea-submission` | `verify_jwt = false` | Origin allowlist; POST only; max content length 16 KB; JSON parse; NFKC sanitize and control-char removal; `idea` 1–140 code points; `template` null or allowlisted (`store`, `restaurant`, `clinic`, `corporate`, `education`, `booking`, `real-estate`, `games`, `portfolio`, plus legacy `business`); ticket; Turnstile; honeypot `companyWebsite` returns 200; IP hash + rate-limit RPC; optional authenticated user. | Inserts `idea_submissions` (`idea`, `template`, `user_id`, `rate_limit_ip_hash`) with service role; returns `{ reference: 'IDEA-XXXXXXXX' }`; schedules `notify-owner` with summary truncated to 240 chars. |
| `submit-contact-message` | `verify_jwt = false` | Origin allowlist; POST only; ≤16 KB; honeypot; validation; ticket; Turnstile; IP hash + rate-limit RPC. | Inserts `contact_messages` with service role; schedules `notify-owner`; returns `{ success: true }`. Depends on table DDL missing from repo. |
| `submit-privacy-request` | `verify_jwt = false` | Origin allowlist; POST only; ≤16 KB; honeypot; validation; ticket; Turnstile; IP hash + rate-limit RPC. | Inserts `privacy_requests` with service role; returns `{ success: true }`. Depends on table DDL missing from repo. |
| `notify-owner` | Not listed in `config.toml` → default JWT verification; additionally requires `Authorization: Bearer ${SUPABASE_SERVICE_ROLE_KEY}`. | POST only; payload validation (reference ≤40, project type ≤80, summary ≤300, optional name ≤120, contact ≤254, valid contact email); reads `site_settings.notification_channels`. | Telegram message if channel enabled (default true) and `TELEGRAM_BOT_TOKEN`/`TELEGRAM_CHAT_ID` set; Resend owner email if channel enabled (default false) and `RESEND_API_KEY`/`OWNER_EMAIL` set; Resend requester confirmation whenever `RESEND_API_KEY` and requester email exist; 2 retries with 3-second abort; returns 204. |
| `_shared/notify-owner.ts` | Internal helper | Fire-and-forget call to `${SUPABASE_URL}/functions/v1/notify-owner` with service-role bearer/apikey; 2 attempts, 3-second timeout; uses `EdgeRuntime.waitUntil` when available; failures isolated/logged. | No direct DB writes. |
| `_shared/auth.ts` | Internal helper | `readJwtRole(token)`, `isAnonToken(token, anonKey)` (true when token empty, equals anon key, or JWT role is `anon`). | — |

Config observation: `supabase/config.toml` explicitly sets `verify_jwt = false` for `submit-project-request`, `save-idea-submission`, `submit-contact-message`, and `submit-privacy-request`. `verify-turnstile` and `notify-owner` rely on the platform default and use the anon/service credentials respectively. `docs/LAUNCH-CHECKLIST.md` claims all six public functions have `verify_jwt = false`; that wording is inaccurate.

---

## 7. How the idea gate and preview work now

Files: `src/components/home/idea-gate.tsx`, `idea-preview.tsx`, `idea-clarify.tsx`, `template-wireframes.tsx`, `src/lib/idea-templates.ts`, `src/lib/supabase/submissions.ts`, locales in `src/locales/{en,ar}.json`.

### Flow

1. **Input and prerequisites** (`idea-gate.tsx`):
   - Idea input is validated with zod: trimmed, 1–140 characters.
   - Turnstile is required when `VITE_TURNSTILE_SITE_KEY` is configured.
   - On mount / after each captcha reset, the gate records `startedAt` and fetches a signed `formTicket` via `getProjectRequestFormTicket()` (a `GET` to `submit-project-request`).
   - Submission is blocked until 3 seconds have elapsed since the ticket fetch, a Turnstile token exists, and 30 seconds have passed since the last successful submit in `sessionStorage` (`arcorbit-idea-submission-last-submit`).
2. **Local classification**:
   - `resolveIdeaCategory(trimmed)` runs **before** saving. It currently defaults to the local keyword matcher `matchIdeaCategory`; it is already an async provider seam (`IdeaCategoryMatcher`) with a catch fallback to keywords. No external AI call exists today.
   - Matcher: normalizes AR/EN text (lowercase, diacritic/tatweel removal, Arabic letter folding, non-alphanumeric to spaces); scores weighted keywords (`phrase = 5`, generic single word `2`, other single word `3`) across 9 concrete categories (`store`, `restaurant`, `clinic`, `corporate`, `education`, `booking`, `real-estate`, `games`, `portfolio`); requires score ≥3 and a strict lead, with concrete evidence taking precedence over generic evidence such as "booking", "official website", or "gallery"; otherwise returns `{ category: 'other', confident: false }`.
   - Display text is sanitized with `sanitizeIdeaDisplay`: strips control/bidi characters and caps at 120 characters with `…`.
3. **Save**:
   - `saveIdeaSubmission(idea, template, turnstileToken, formTicket)` invokes `save-idea-submission` with `template` set to the confident category id or `null`.
   - Server verifies origin, ticket, Turnstile, IP rate limit, and allowlisted template, then inserts `idea_submissions` with the service role and returns an `IDEA-XXXXXXXX` reference. `notify-owner` is scheduled asynchronously.
   - On failure the gate shows a mapped localized error, clears Turnstile/ticket, and refreshes the captcha.
4. **Preview**:
   - On save success, the gate increments a session key and renders `IdeaPreview` with the submitted idea and locally matched category.
   - Confident category → `IdeaPreview`: category label/tagline, localized 3-item feature list, a category-specific CSS wireframe (`TemplateWireframe`) with `role="img"` and localized label, sanitized idea text in a `dir="auto"` wrapping paragraph, eyebrow "Preliminary direction · Not a quotation", disclaimer, a `Start` link to `/start?idea=<encoded idea>`, and `Try another idea` (resets the gate). No prices or timelines are shown.
   - Not confident (`other`) → `IdeaClarify`: shows the original idea, a generic `ClarifyBody` wireframe, and three fixed questions: what it is, who it is for, and which features matter. On submit it joins original idea + answers, re-runs the local matcher, and either resolves to a concrete category or shows the "still unsure" status message.
   - Clarification answers live only in local component state. They change the preview and the `Start` link query, but are not sent to the server and are not stored in the saved `idea_submissions` row. The `Start` link to `/start?idea=...` is the only handoff.
5. **Localization and honesty**: all category names, taglines, features, clarify questions, wireframe labels, and disclaimers exist in both `en.json` and `ar.json`; the 9 concrete category IDs align between locale keys, wireframes, and the Edge Function allowlist (`other` is preview-only; legacy `business` remains accepted server-side).

### Implications for a Vision feature

- The category taxonomy and wireframes are already stable; AI can return the same category IDs and richer copy/questions without redesigning the preview shell.
- Because saving currently happens with the locally matched category, Vision should return/persist the server-verified analysis and update `template` at the same time; otherwise admin data would disagree with what the preview showed.
- Clarify answers are a natural second input to AI analysis, but there is no endpoint or persistence for them today.

---

## 8. Environment variable names (names only)

No values were read or printed. `.env` exists locally and is ignored by git.

### Frontend (build-time, exposed in the bundle)

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`
- `VITE_TURNSTILE_SITE_KEY`
- `VITE_SITE_URL`

Only `VITE_*` values reach browser code. Never put `SUPABASE_SERVICE_ROLE_KEY`, `TURNSTILE_SECRET_KEY`, or any AI key behind a `VITE_` name.

### Supabase Edge Functions (server secrets)

- `ALLOWED_ORIGINS`
- `TURNSTILE_SECRET_KEY`
- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `TELEGRAM_BOT_TOKEN`
- `TELEGRAM_CHAT_ID`
- `RESEND_API_KEY`
- `OWNER_EMAIL`

### Documentation drift

- `docs/LAUNCH-CHECKLIST.md` still lists `OWNER_NOTIFICATION_WEBHOOK_URL`, `OWNER_NOTIFICATION_WEBHOOK_SECRET`, `OWNER_NOTIFICATION_EMAIL`, and `OWNER_NOTIFICATION_FROM`, which are not referenced anywhere in code.
- Proposed names for Vision (not currently used): `GEMINI_API_KEY`, `GEMINI_MODEL`, and optionally `GEMINI_DAILY_REQUEST_CAP` / `VISION_ENABLED` as server-side kill switches. These must live only in Edge Function secrets.

---

## 9. Free-tier limits that could be hit

Limits were checked against provider documentation on 2026-12-23. Providers change quotas; confirm in each dashboard before relying on them.

| Service | Free-tier limits relevant here | Likelihood / effect on Arcorbit |
| --- | --- | --- |
| **Supabase Free** | 2 active projects; 500 MB database (shared CPU, 500 MB RAM); 1 GB file storage; 5 GB egress + 5 GB cached egress; 50,000 MAU; 500,000 Edge Function invocations/month; Realtime 200 peak connections and 2M messages/month; **project paused after 1 week of inactivity**; API/DB logs retained 1 day; **no automatic backups**; leaked-password protection not included. | The inactivity pause is the most likely operational failure (site forms, auth, and admin stop working until unpaused). Storage fills at roughly 100 max-size 10 MB files; uploads are validated at ≤10 MB. 5 GB egress is ample for a static SPA plus images unless traffic spikes. 500K Edge invocations is far above expected volume; each project/idea/contact submit is one invocation plus one async `notify-owner` invocation (privacy is a single invocation). Free backup/log gaps are launch risks. |
| **Google Gemini API (free tier)** | Free tier is available for an AI Studio project; limits are enforced per project and measured as RPM, input TPM, and RPD (RPD resets at midnight Pacific). Google's current docs no longer publish one fixed table for every model in the rate-limit page; the authoritative values are shown in the AI Studio rate-limit dashboard and vary by model. Third-party trackers in late 2026 report roughly low-double-digit RPM and a few hundred RPD for free Flash/Flash-Lite-class models — treat that only as a planning assumption. Free-tier prompts may be used to improve Google products; verify the current terms and disclose in the privacy policy. | **Most likely new bottleneck after adding Vision.** A small burst or bot traffic can exhaust daily free RPD, after which users see expired previews unless there is a global daily budget, per-IP rate limit, caching, and fallback to the local matcher. Free-tier data-use terms mean the idea text leaves the Supabase/Google Cloud project boundary; add privacy copy and avoid sending contact details or PII in prompts. Never call Gemini from the browser; keep the key in an Edge Function secret. |
| **Cloudflare Turnstile Free** | Unlimited challenges/verifications; up to 20 widgets; 10 hostnames per widget; 7-day analytics; WCAG 2.2 AAA; not available in China. | Not a bottleneck. Already integrated on gate, `/start`, contact, privacy, auth, and login. |
| **Resend Free (optional email)** | 3,000 emails/month, 100/day, 3 domains, 30-day retention. Env keys are optional; without `RESEND_API_KEY`, email is skipped. | Could be hit only by a notification storm or >100 emails/day. Owner email is off by default via `notification_channels`; requester confirmation sends whenever `RESEND_API_KEY` exists. |
| **Telegram Bot API** | Free; generous for low-volume owner alerts. | Not a bottleneck at current volume. |
| **Cloudflare Workers Free (if deployed with `wrangler.jsonc`)** | 100,000 requests/day across all Worker scripts (static assets served by Workers). | Unlikely at current traffic; confirm whether static asset requests count in the current plan. |
| **Vercel Hobby (if deployed with `vercel.json`)** | Monthly bandwidth/transfer and fair-use limits; the repo already has CSP/header config for this target. | Static SPA transfer is the only realistic concern. Choose either Vercel or Cloudflare as canonical so headers/CSP stay in sync. |
| **Supabase built-in auth email** | Built-in SMTP is rate-limited for production use; custom SMTP is included on Free. | Verification/reset emails can be throttled until custom SMTP is configured. |

---

## 10. Vision feature (AI idea analysis with free Gemini API) — recommended order

**Effort key:** S = roughly half a day or less; M = roughly 1–3 days; L = multi-day or cross-cutting. Estimates are relative engineering effort, not delivery dates.

### Architecture recommendation

- **Keep the Gemini key server-side** as a Supabase Edge Function secret. Never add a `VITE_GEMINI_*` variable.
- **Extend `save-idea-submission` rather than adding a second browser-facing endpoint as the first step.** The gate already spends one Turnstile token and one signed `formTicket` per submit; Turnstile tokens are single-use. Running Gemini inside `save-idea-submission` after its existing origin/ticket/Turnstile/rate-limit checks means:
  - one request saves the idea and returns the analysis;
  - a Gemini timeout or 429 still saves the idea and returns `analysis: null`, so the client uses the existing local matcher;
  - no second captcha or extra public attack surface.
- **Response contract:** strict JSON validated server-side with zod, category ID restricted to the same 9 concrete categories (plus `other`), confidence boolean, 2–3 short features, up to 3 clarifying questions, locale-aware (`ar` / `en`), length caps, no prices/timelines. Reject anything that fails parsing and fall back.
- **Abuse/cost controls:** inherit the existing 5/hour/IP gate rate limit; add an AI-specific counter and a global daily request cap below the Gemini free RPD; cache normalized-idea → analysis in Postgres with a TTL; circuit-break to keywords after repeated Gemini failures.
- **Privacy:** send only the idea text (and, if later enabled, clarify answers), never email/phone/IP; add EN/AR disclosure that an AI service processes the idea to suggest a direction; update `privacy` and `terms` copy; verify Gemini free-tier data-use terms before enabling.

### Ordered plan

| # | Step | Effort | Depends on | Done when |
| --- | --- | --- | --- | --- |
| 0 | **Close audit prerequisites:** verify live DB; add one migration for missing DDL/RLS/grants on `contact_messages`, `privacy_requests`, `error_logs` (or confirm they exist in prod and record it); either wire client error reporting to `error_logs` or remove misleading policy/UI claims; align `config.toml`, `LAUNCH-CHECKLIST`, and `SETUP` docs. | M | Live DB access (out of scope here) | Every table/function the app calls exists with RLS; docs match deployed config; no console/network failures on contact/privacy/error paths. |
| 1 | **Freeze the Vision contract and copy:** shared zod schema (category, confident, summary, 3 features, 3 questions, locale, model metadata); prompt template for AR/EN; localized UI strings for AI-generated content, loading state, and AI disclosure; update privacy/legal notes. | S | Product sign-off on categories and disclaimer wording | Schema unit tests pass; `en.json`/`ar.json` keys complete; no user-facing text hardcoded. |
| 2 | **DB migration for analysis:** add nullable analysis fields to `idea_submissions` (e.g., `analysis_source` keyword/gemini, `analysis_model`, `analysis_confidence`, `analysis_payload jsonb`, `analysis_at`) plus an AI usage/quota table (or extend rate-limit tables with an AI counter) and optional normalized-idea cache; keep admin-select/service-role-write RLS. Regenerate `database.types.ts`. | M | Step 1 | Migration is idempotent, RLS forced, no client write access; types compile. |
| 3 | **Server analysis in `save-idea-submission`:** after existing verification, call Gemini `generateContent` with JSON response mode, input truncation, ≤6–8s timeout, at most one limited retry, strict output validation, persisted `template` and analysis columns, global daily cap + circuit breaker; on any failure return `analysis: null` and keep the row. Add server secrets `GEMINI_API_KEY`, `GEMINI_MODEL`, cap/kill-switch names. | M | Steps 1–2 | Verified requests return a normalized analysis in AR/EN; forced 429/timeout/malformed JSON still saves and returns null analysis; quota tests prevent exceeding configured daily cap. |
| 4 | **Client integration and degradation:** `openGate` consumes the server analysis returned by `saveIdeaSubmission`; preview renders AI summary/features/questions while keeping category wireframe, no-price/no-timeline disclaimer, sanitized text, RTL/LTR, accessible labels; when `analysis` is null use the existing keyword matcher exactly as today; remove the pre-save local-only dependency or keep it as instant fallback. | M | Step 3 | Gate shows a loading state, never blocks on AI, falls back transparently; AR/EN, dark/light, mobile, reduced motion, keyboard/focus verified in browser. |
| 5 | **Clarification follow-up (optional second pass):** let `IdeaClarify` submit the combined answers for one additional analysis using a fresh ticket/Turnstile (new rate-limited endpoint or guarded mode) and persist resolved category/answers; decide whether answers also prefill `/start`. | M | Steps 3–4 | Answered clarify requests can resolve with AI or keyword fallback, are rate-limited, and saved data reflects the resolved category and answers. |
| 6 | **Admin idea queue:** add an `ideas` section for `idea_submissions` showing idea, AI/local category, source, confidence, model, status, and actions; point `new_idea` notifications to it; optionally show AI summary. Keep admin-only RLS. | M | Steps 2–3 | Admins can review/triage ideas; notifications open the correct section; no service-role key in browser. |
| 7 | **Quota, cache, and safety hardening:** finalize per-IP + global daily caps, cache TTL, circuit breaker thresholds, payload/retention policy, and non-PII logging; monitor Gemini 429 rates and invocation counts. | S | Step 3 | Load/failure tests show free-tier RPD cannot be exhausted by one IP or a retry loop; identical ideas hit cache; kill switch disables AI instantly. |
| 8 | **QA and rollout:** extend the existing matcher case set with AR/EN ambiguous ideas; test Gemini JSON failures, timeout, 429, malformed/oversized output, and XSS/bidi input; browser checks both themes/locales/mobile; stage behind kill switch; add runbook notes. | M | Steps 4–7 | Test suite and Playwright checks pass; fallback path is indistinguishable in layout; rollback is a single server flag. |

**Overall estimate:** Steps 1–4 and 7 are the minimum useful Vision MVP (roughly **M–L** total); Steps 5–6 and 8 bring it to production quality (**L** total).

---

## 11. Audit findings / risks (prioritized)

1. **High — missing schema for `contact_messages`, `privacy_requests`, `error_logs` in repo SQL.** Edge Functions and admin screens depend on them. Verify the live project and add an idempotent migration; do not assume deployment state.
2. **High — Supabase Free inactivity pause and no backups.** A week without traffic pauses the project; there are no automated backups on Free. Document an unpause/backup procedure or plan an upgrade before depending on production data.
3. **Medium — client error reporting not connected to `error_logs`.** `src/lib/errors.ts` appends to `localStorage` only; the admin Errors screen and notification triggers will remain empty unless something else writes rows.
4. **Medium — idea submissions are invisible to admins.** No UI lists `idea_submissions`, and the `new_idea` notification links to `leads`, which only queries `project_requests`.
5. **Medium — clarification data loss.** `IdeaClarify` answers are not saved or sent; the saved row keeps `template = null` even if the preview resolved. Vision work should fix this while adding analysis persistence.
6. **Medium — documentation/config drift.** Stale `OWNER_NOTIFICATION_*` names, inaccurate "six public functions" wording, and missing deploy commands for contact/privacy functions can cause deployment mistakes. `setup.sql` vs initial migration drift also means the live schema should be diffed, not inferred.
7. **Medium — Privacy/data-use for Gemini.** Free-tier prompts are sent to Google and may be used to improve Google products under current terms; update privacy copy and avoid PII in prompts. Add server-side kill switch and quota cap.
8. **Low — legacy `packages` table.** Public select/admin policies remain although the product no longer uses packages/prices. Harmless if empty, but it is dead schema surface that should be removed in a future migration.
9. **Low — `site_settings` is fully public-readable.** Fine for social links and flags, but future settings must never include secrets or private operational data.
10. **Low — rate limits are shared and strict (5/hour/IP across project + idea + contact + privacy via the RPC; combined DB trigger for project + idea).** This is good against abuse but can surprise users on shared office/NAT IPs or during testing; error copy should make the wait clear.
11. **Low — no admin MFA enforcement and no role-management UI.** Role promotion requires manual SQL (`make-admin.sql`); confirm operational ownership and MFA setup for admin accounts.

---

## Sources for free-tier figures (checked 2026-12-23)

- Supabase pricing: https://supabase.com/pricing
- Gemini API rate limits (redirects to AI Studio docs; exact text-model free limits are shown per project in the AI Studio dashboard): https://ai.google.dev/gemini-api/docs/rate-limits → https://aistudio.google.com/docs/rate-limits
- Cloudflare Turnstile plans: https://developers.cloudflare.com/turnstile/plans/
- Cloudflare Workers limits/pricing: https://developers.cloudflare.com/workers/platform/limits/ and https://developers.cloudflare.com/workers/platform/pricing/
- Resend pricing: https://resend.com/pricing

---

## Verification notes

- Branch `audit`; only `docs/AUDIT.md` added.
- No SQL executed, no deployment, no secret values inspected, no existing files modified.

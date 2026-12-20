# Security and RLS verification

Run these checks against a non-production project with separate anonymous, client, and admin test accounts. Do not use real client information in test records.

## Database access

- [ ] Anonymous requests can select only published content and site settings.
- [ ] Anonymous requests cannot select profiles, roles, project requests, idea submissions, projects, milestones, files, messages, or notifications.
- [ ] Anonymous requests can submit project requests and idea submissions through their verified Edge Functions; direct table inserts are rejected.
- [ ] Anonymous requests cannot select project requests or idea submissions.
- [ ] A client can read only their own profile and project-related rows, and cannot read or change another client's rows.
- [ ] A client cannot grant roles, change their own role, edit published content, or access admin-only request notes.
- [ ] A client can create messages only for their own project and cannot impersonate another sender.
- [ ] An admin can manage content and operational data through the `has_role`-checked policies.
- [ ] Invalid role values, oversized requests, and malformed project IDs are rejected by database constraints or the Edge Function.

## Storage access

- [ ] Portfolio and avatar objects can be read publicly.
- [ ] Only an authenticated user can upload or manage objects in their own user-ID folder in `project-files`.
- [ ] A client cannot read, overwrite, or delete files in another user's folder.
- [ ] Admin access to private project files works only for an account with the admin role.
- [ ] Disallowed file extensions, oversized uploads, and mismatched file signatures are rejected.

## Authentication and operations

- [ ] Unauthenticated users are redirected from `/portal` and `/admin`.
- [ ] A client account without the admin role cannot open `/admin`; direct Supabase requests remain blocked by RLS.
- [ ] Email confirmation, password reset, and Google sign-in redirects point only to configured application URLs.
- [ ] The service-role key exists only in Supabase function secrets and is absent from browser bundles and public environment files.
- [ ] The request Edge Function rejects honeypot submissions, over-limit fields, invalid attachments, and rate-limited requests.
- [ ] Realtime updates expose only rows permitted by the corresponding table's RLS policy.
- [ ] Production responses include the configured CSP and other headers from `public/_headers`.

## What is protected

- Public content is readable only when published; site settings use the public read policy.
- Project requests and idea submissions are written by server-side Edge Functions after field validation, Turnstile verification, a signed time-trap ticket, and IP/email rate checks. Their raw tables are not writable by anonymous clients.
- Runtime error reports contain only a route, a bounded error class, a short reference, and a bounded browser user-agent. Anonymous and signed-in visitors can insert reports; only admins can read or resolve them. Reports are IP-rate-limited and expire through scheduled cleanup.
- Notifications are scoped to each recipient. Database triggers create admin alerts for new work and client alerts for project updates; the admin-only notification RPC validates the role before inserting client-facing messages.
- Owner alerts run in the `notify-owner` Edge Function. Telegram and Resend credentials stay in Supabase Function secrets, and delivery retries never block a saved request.
- Client records are scoped to the signed-in user. Admin access is checked through `has_role` and independently enforced by row-level security.
- Private project files are stored in the `project-files` bucket. Public portfolio and avatar buckets have public read access only; authenticated writes are folder-scoped.
- Browser code contains only the Supabase URL, anon key, and Turnstile site key. The service-role key and Turnstile secret belong in Supabase Function secrets only.

## Key rotation

1. If a browser key is exposed beyond the intended public anon key, rotate it in Supabase **Project Settings → API** and update the host's `VITE_SUPABASE_ANON_KEY`.
2. Rotate the service-role key in Supabase and immediately update `SUPABASE_SERVICE_ROLE_KEY` in Function secrets. Redeploy affected functions and remove the old value.
3. Rotate the Turnstile secret in Cloudflare and update `TURNSTILE_SECRET_KEY` in Function secrets. Update the public `VITE_TURNSTILE_SITE_KEY` when the site key itself changes.
4. Review Supabase Auth, Function, and database logs for suspicious activity. Never paste secrets into issues or client-side source files.

## Supabase Auth recommendations

- Enable email confirmation in **Authentication → Sign In / Providers → Email** before production.
- Enable leaked-password protection in **Authentication → Security and Protection**.
- Configure Turnstile as the CAPTCHA provider in Supabase Auth, using the matching site and secret keys. This makes the `captchaToken` passed by the client effective for password sign-in, signup, and reset.
- Add `arcorbit.dev` as an allowed hostname in the Turnstile widget configuration and use `https://arcorbit.dev` for production Auth redirects.
- Require MFA for every administrator. Use a separate admin identity, keep recovery codes offline, and remove admin roles promptly when access is no longer needed.

## Manual RLS and abuse checklist

- [ ] Run `supabase/setup.sql`, `supabase/security.sql`, `supabase/blog-seed.sql`, and `supabase/errors-notifications.sql` in that order; verify every public application table has both `relrowsecurity` and `relforcerowsecurity` enabled.
- [ ] With an anon key, query each content table and confirm only published rows are visible. Confirm no private table returns rows.
- [ ] Attempt direct anon inserts, updates, and deletes on project requests and idea submissions; all must be denied.
- [ ] Submit each form through its Edge Function with a missing, invalid, expired, or reused Turnstile token; each request must be rejected without a row being created.
- [ ] Submit more than five requests from one IP in one hour, then repeat using one email from different IPs; confirm the limit is enforced.
- [ ] Sign in as two client accounts and try cross-account reads, updates, messages, file access, and notification changes.
- [ ] Sign in as a client and attempt admin APIs, role changes, and content writes. Then repeat with a user granted the admin role and verify the audit log records admin table changes.
- [ ] Try path traversal, mismatched MIME/extension, oversized files, and another user's folder when using `project-files`.
- [ ] Verify CSP, HSTS, and the remaining response headers on the deployed site; confirm `/admin` and `/portal` send `noindex, nofollow`.
- [ ] Test email confirmation, password reset, CAPTCHA failure, MFA recovery, and session sign-out after 30 minutes without activity.

## Before production

Re-run the checks after every policy, function, or storage change. Review Supabase logs for denied or unexpected access, rotate any key that was exposed, and verify that backups and account recovery settings are configured.

create extension if not exists pg_cron;

create table if not exists public.audit_log (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users (id) on delete set null,
  table_name text not null,
  action text not null check (action in ('INSERT', 'UPDATE', 'DELETE')),
  record_id text,
  changed_at timestamptz not null default now()
);

do $$
begin
  create type public.project_request_status as enum ('new', 'contacted', 'in_progress', 'closed');
exception when duplicate_object then null;
end; $$;
do $$
begin
  create type public.project_status as enum ('planning', 'in_progress', 'review', 'completed', 'on_hold');
exception when duplicate_object then null;
end; $$;
do $$
begin
  create type public.idea_submission_status as enum ('new', 'reviewed', 'archived');
exception when duplicate_object then null;
end; $$;

alter table public.project_requests add column if not exists rate_limit_email_hash varchar(64);
alter table public.project_requests add column if not exists rate_limit_ip_hash varchar(64);
alter table public.idea_submissions add column if not exists rate_limit_ip_hash varchar(64);

alter table public.project_requests
  drop constraint if exists project_requests_rate_hashes;
alter table public.project_requests
  add constraint project_requests_rate_hashes check (
    (rate_limit_email_hash is null or rate_limit_email_hash ~ '^[a-f0-9]{64}$') and
    (rate_limit_ip_hash is null or rate_limit_ip_hash ~ '^[a-f0-9]{64}$')
  );
alter table public.idea_submissions
  drop constraint if exists idea_submissions_rate_ip_hash_format;
alter table public.idea_submissions
  add constraint idea_submissions_rate_ip_hash_format check (
    rate_limit_ip_hash is null or rate_limit_ip_hash ~ '^[a-f0-9]{64}$'
  );
alter table public.project_requests
  drop constraint if exists project_requests_email_format;
alter table public.project_requests
  add constraint project_requests_email_format check (
    email is null or email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
  ) not valid;
alter table public.project_requests
  drop constraint if exists project_requests_phone_format;
alter table public.project_requests
  add constraint project_requests_phone_format check (
    phone is null or phone ~ '^[+0-9٠-٩() .-]{5,40}$'
  ) not valid;
alter table public.project_requests
  drop constraint if exists project_requests_whatsapp_format;
alter table public.project_requests
  add constraint project_requests_whatsapp_format check (
    whatsapp is null or whatsapp ~ '^[+@[:alnum:]_ .-]{3,40}$'
  ) not valid;
alter table public.project_requests
  drop constraint if exists project_requests_telegram_format;
alter table public.project_requests
  add constraint project_requests_telegram_format check (
    telegram is null or telegram ~ '^@?[A-Za-z0-9_]{3,32}$'
  ) not valid;

do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'project_requests'
      and column_name = 'status' and udt_name <> 'project_request_status'
  ) then
    alter table public.project_requests alter column status drop default;
    alter table public.project_requests
      alter column status type public.project_request_status using status::public.project_request_status;
    alter table public.project_requests alter column status set default 'new';
  end if;
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'projects'
      and column_name = 'status' and udt_name <> 'project_status'
  ) then
    alter table public.projects alter column status drop default;
    alter table public.projects
      alter column status type public.project_status using status::public.project_status;
    alter table public.projects alter column status set default 'planning';
  end if;
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'idea_submissions'
      and column_name = 'status' and udt_name <> 'idea_submission_status'
  ) then
    alter table public.idea_submissions alter column status drop default;
    alter table public.idea_submissions
      alter column status type public.idea_submission_status using status::public.idea_submission_status;
    alter table public.idea_submissions alter column status set default 'new';
  end if;
end; $$;

create or replace function public.enforce_submission_rate_limit()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  recent_count integer;
  email_hash text;
begin
  if new.rate_limit_ip_hash is null then
    raise exception 'Missing rate limit key';
  end if;
  email_hash := nullif(to_jsonb(new) ->> 'rate_limit_email_hash', '');

  perform pg_advisory_xact_lock(
    hashtextextended('ip:' || new.rate_limit_ip_hash, 0)
  );
  if tg_table_name = 'project_requests' and email_hash is not null then
    perform pg_advisory_xact_lock(
      hashtextextended('email:' || email_hash, 0)
    );
    select count(*) into recent_count
    from public.project_requests
    where rate_limit_email_hash = email_hash
      and created_at >= now() - interval '1 hour';
    if recent_count >= 5 then
      raise exception 'Submission rate limit exceeded';
    end if;
  end if;

  select
    (select count(*) from public.project_requests
      where rate_limit_ip_hash = new.rate_limit_ip_hash
        and created_at >= now() - interval '1 hour')
    +
    (select count(*) from public.idea_submissions
      where rate_limit_ip_hash = new.rate_limit_ip_hash
        and created_at >= now() - interval '1 hour')
  into recent_count;
  if recent_count >= 5 then
    raise exception 'Submission rate limit exceeded';
  end if;
  return new;
end;
$$;

drop trigger if exists limit_project_request_submissions on public.project_requests;
create trigger limit_project_request_submissions
  before insert on public.project_requests
  for each row execute function public.enforce_submission_rate_limit();
drop trigger if exists limit_idea_submissions on public.idea_submissions;
create trigger limit_idea_submissions
  before insert on public.idea_submissions
  for each row execute function public.enforce_submission_rate_limit();

create or replace function public.audit_admin_change()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  changed_row jsonb;
  actor uuid := auth.uid();
begin
  if actor is null or not public.has_role(actor, 'admin') then
    if tg_op = 'DELETE' then return old; end if;
    return new;
  end if;

  if tg_op = 'DELETE' then
    changed_row := to_jsonb(old);
  else
    changed_row := to_jsonb(new);
  end if;

  insert into public.audit_log (actor_id, table_name, action, record_id)
  values (
    actor,
    tg_table_name,
    tg_op,
    coalesce(changed_row ->> 'id', changed_row ->> 'user_id')
  );
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

alter table public.audit_log enable row level security;
alter table public.audit_log force row level security;
drop policy if exists "Admins read audit log" on public.audit_log;
create policy "Admins read audit log" on public.audit_log
  for select to authenticated using (public.has_role(auth.uid(), 'admin'));

do $$
declare
  table_name text;
  secure_tables text[] := array[
    'profiles', 'user_roles', 'services', 'portfolio_items', 'packages',
    'project_requests', 'project_request_notes', 'idea_submissions', 'projects',
    'project_milestones', 'project_files', 'messages', 'testimonials',
    'blog_posts', 'site_settings', 'notifications',
    'project_request_rate_limits', 'audit_log',
    'project_preview_versions', 'preview_generation_limits', 'preview_runs'
  ];
  audited_tables text[] := array[
    'profiles', 'user_roles', 'services', 'portfolio_items', 'packages',
    'project_requests', 'project_request_notes', 'idea_submissions', 'projects',
    'project_milestones', 'project_files', 'messages', 'testimonials',
    'blog_posts', 'site_settings', 'notifications',
    'project_preview_versions'
  ];
begin
  foreach table_name in array secure_tables loop
    execute format('alter table public.%I enable row level security', table_name);
    execute format('alter table public.%I force row level security', table_name);
  end loop;

  foreach table_name in array audited_tables loop
    execute format('drop trigger if exists audit_admin_changes on public.%I', table_name);
    execute format(
      'create trigger audit_admin_changes after insert or update or delete on public.%I for each row execute function public.audit_admin_change()',
      table_name
    );
  end loop;
end; $$;

drop policy if exists "Anonymous project request insert" on public.project_requests;
drop policy if exists "Anonymous idea submission insert" on public.idea_submissions;
drop policy if exists "Authenticated idea submission insert" on public.idea_submissions;

revoke all on all tables in schema public from anon, authenticated;
revoke all on schema public from public;
grant usage on schema public to anon, authenticated, service_role;

grant select on public.services, public.portfolio_items, public.packages,
  public.testimonials, public.blog_posts, public.site_settings to anon, authenticated;

grant select, update on public.profiles to authenticated;
grant select on public.user_roles to authenticated;
grant select on public.project_requests, public.idea_submissions, public.projects,
  public.project_milestones, public.project_files, public.messages,
  public.project_preview_versions, public.preview_runs,
  public.notifications, public.project_request_notes, public.audit_log
to authenticated;
grant insert on public.messages, public.project_files to authenticated;
grant update on public.notifications to authenticated;

grant insert, update, delete on public.profiles, public.user_roles, public.services,
  public.portfolio_items, public.packages, public.project_requests,
  public.idea_submissions, public.projects, public.project_milestones,
  public.project_files, public.messages, public.testimonials, public.blog_posts,
  public.site_settings, public.notifications, public.project_request_notes
to authenticated;

revoke all on public.project_request_rate_limits, public.audit_log,
  public.preview_generation_limits, public.preview_runs
  from anon, authenticated;
grant select on public.project_request_rate_limits to service_role;

do $$
begin
  if to_regclass('public.error_logs') is not null then
    execute 'grant insert on public.error_logs to anon, authenticated';
    execute 'grant select, update on public.error_logs to authenticated';
  end if;
end; $$;

do $$
declare
  function_record record;
begin
  for function_record in
    select p.oid::regprocedure as signature, p.prosecdef
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
  loop
    execute format(
      'revoke all on function %s from public, anon, authenticated',
      function_record.signature
    );
    if function_record.prosecdef then
      execute format(
        'alter function %s set search_path = public, pg_temp',
        function_record.signature
      );
    end if;
  end loop;
end; $$;

grant execute on function public.consume_project_request_rate_limit(text)
  to service_role;
grant execute on function public.consume_preview_generation_limit(uuid, integer, integer)
  to service_role;
grant execute on function public.consume_preview_rate_limit(text, integer, integer, text, integer)
  to service_role;
grant execute on function public.has_role(uuid, public.app_role)
  to authenticated;

do $$
begin
  if to_regclass('cron.job') is not null
    and not exists (
      select 1 from cron.job where jobname = 'qg-project-request-rate-limit-cleanup'
    )
  then
    perform cron.schedule(
      'qg-project-request-rate-limit-cleanup',
      '17 * * * *',
      'delete from public.project_request_rate_limits where window_started_at < now() - interval ''2 days'''
    );
  end if;
  if to_regclass('cron.job') is not null
    and not exists (
      select 1 from cron.job where jobname = 'arcorbit-preview-runs-cleanup'
    )
  then
    perform cron.schedule(
      'arcorbit-preview-runs-cleanup',
      '29 * * * *',
      'delete from public.preview_runs where expires_at < now()'
    );
  end if;
end; $$;

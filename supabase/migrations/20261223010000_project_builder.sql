create extension if not exists pgcrypto;

create table if not exists public.project_preview_versions (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  version_number integer not null,
  title text not null default '',
  summary text not null default '',
  analysis jsonb not null default '{}'::jsonb,
  files jsonb not null,
  change_summary text not null default '',
  instruction text,
  rejection_feedback text,
  source_version_id uuid references public.project_preview_versions (id) on delete set null,
  status varchar(16) not null default 'pending',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint project_preview_versions_number_positive check (version_number between 1 and 10000),
  constraint project_preview_versions_title_length check (char_length(title) <= 120),
  constraint project_preview_versions_summary_length check (char_length(summary) <= 2000),
  constraint project_preview_versions_change_summary_length check (char_length(change_summary) <= 1000),
  constraint project_preview_versions_instruction_length check (instruction is null or char_length(instruction) <= 600),
  constraint project_preview_versions_feedback_length check (rejection_feedback is null or char_length(rejection_feedback) <= 600),
  constraint project_preview_versions_analysis_object check (jsonb_typeof(analysis) = 'object'),
  constraint project_preview_versions_files_array check (
    jsonb_typeof(files) = 'array' and jsonb_array_length(files) between 1 and 8
  ),
  constraint project_preview_versions_status_check check (status in ('pending', 'approved', 'rejected')),
  constraint project_preview_versions_project_number_unique unique (project_id, version_number),
  constraint project_preview_versions_source_not_self check (source_version_id is null or source_version_id <> id)
);

create index if not exists project_preview_versions_project_created_idx
  on public.project_preview_versions (project_id, version_number desc);
create index if not exists project_preview_versions_user_idx
  on public.project_preview_versions (user_id);

alter table public.projects add column if not exists approved_at timestamptz;
alter table public.projects add column if not exists approved_version_id uuid;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'projects_approved_version_fk'
      and conrelid = 'public.projects'::regclass
  ) then
    alter table public.projects
      add constraint projects_approved_version_fk
      foreign key (approved_version_id)
      references public.project_preview_versions (id)
      on delete set null;
  end if;
end; $$;

create table if not exists public.preview_generation_limits (
  user_id uuid primary key references auth.users (id) on delete cascade,
  hour_started_at timestamptz not null default now(),
  hour_count integer not null default 0,
  day_started_at timestamptz not null default now(),
  day_count integer not null default 0,
  last_generation_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint preview_generation_limits_counts check (hour_count >= 0 and day_count >= 0)
);

create index if not exists preview_generation_limits_last_idx
  on public.preview_generation_limits (last_generation_at);

drop trigger if exists set_updated_at on public.project_preview_versions;
create trigger set_updated_at before update on public.project_preview_versions
  for each row execute function public.set_updated_at();

drop trigger if exists set_updated_at on public.preview_generation_limits;
create trigger set_updated_at before update on public.preview_generation_limits
  for each row execute function public.set_updated_at();

create or replace function public.consume_preview_generation_limit(
  _user_id uuid,
  _hour_limit integer default 12,
  _day_limit integer default 40
)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  now_utc timestamptz := now();
  existing public.preview_generation_limits%rowtype;
  next_hour_count integer;
  next_day_count integer;
begin
  if _user_id is null then
    raise exception 'Missing generation user';
  end if;
  if _hour_limit is null or _day_limit is null
    or _hour_limit < 1 or _hour_limit > 1000
    or _day_limit < 1 or _day_limit > 10000 then
    raise exception 'Invalid generation limit';
  end if;

  perform pg_advisory_xact_lock(
    hashtextextended('preview-generation:' || _user_id::text, 0)
  );

  delete from public.preview_generation_limits
  where last_generation_at is not null
    and last_generation_at < now_utc - interval '3 days';

  select * into existing
  from public.preview_generation_limits
  where user_id = _user_id
  for update;

  if not found then
    insert into public.preview_generation_limits (
      user_id, hour_started_at, hour_count, day_started_at, day_count, last_generation_at
    )
    values (_user_id, now_utc, 1, now_utc, 1, now_utc);
    return true;
  end if;

  next_hour_count := case
    when existing.hour_started_at <= now_utc - interval '1 hour' then 1
    else existing.hour_count + 1
  end;
  next_day_count := case
    when existing.day_started_at <= now_utc - interval '1 day' then 1
    else existing.day_count + 1
  end;

  if next_hour_count > _hour_limit or next_day_count > _day_limit then
    update public.preview_generation_limits
    set last_generation_at = now_utc, updated_at = now_utc
    where user_id = _user_id;
    return false;
  end if;

  update public.preview_generation_limits
  set
    hour_started_at = case
      when existing.hour_started_at <= now_utc - interval '1 hour' then now_utc
      else existing.hour_started_at
    end,
    hour_count = next_hour_count,
    day_started_at = case
      when existing.day_started_at <= now_utc - interval '1 day' then now_utc
      else existing.day_started_at
    end,
    day_count = next_day_count,
    last_generation_at = now_utc,
    updated_at = now_utc
  where user_id = _user_id;

  return true;
end;
$$;

alter table public.project_preview_versions enable row level security;
alter table public.project_preview_versions force row level security;
drop policy if exists "Clients read own preview versions" on public.project_preview_versions;
create policy "Clients read own preview versions" on public.project_preview_versions
  for select to authenticated
  using (
    user_id = auth.uid()
    and exists (
      select 1 from public.projects p
      where p.id = project_id and p.client_id = auth.uid()
    )
  );
drop policy if exists "Admins manage preview versions" on public.project_preview_versions;
create policy "Admins manage preview versions" on public.project_preview_versions
  for all to authenticated
  using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));

alter table public.preview_generation_limits enable row level security;
alter table public.preview_generation_limits force row level security;

revoke all on public.project_preview_versions from public, anon, authenticated;
revoke all on public.preview_generation_limits from public, anon, authenticated;
grant select on public.project_preview_versions to authenticated;
grant all on public.project_preview_versions to service_role;
grant all on public.preview_generation_limits to service_role;

revoke all on function public.consume_preview_generation_limit(uuid, integer, integer)
  from public, anon, authenticated;
grant execute on function public.consume_preview_generation_limit(uuid, integer, integer)
  to service_role;

do $$
begin
  if exists (
    select 1 from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'audit_admin_change'
  ) then
    drop trigger if exists audit_admin_changes on public.project_preview_versions;
    create trigger audit_admin_changes
      after insert or update or delete on public.project_preview_versions
      for each row execute function public.audit_admin_change();
  end if;
end; $$;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
    and not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'project_preview_versions'
    ) then
    alter publication supabase_realtime add table public.project_preview_versions;
  end if;
end; $$;

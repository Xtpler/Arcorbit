-- Public interactive previews, per-IP/global limits and preview_runs retention.
begin;

create extension if not exists pgcrypto;

alter table public.project_request_rate_limits
  add column if not exists day_started_at timestamptz not null default now();
alter table public.project_request_rate_limits
  add column if not exists day_count integer not null default 0;
alter table public.project_request_rate_limits
  drop constraint if exists project_request_rate_limits_day_count_nonnegative;
alter table public.project_request_rate_limits
  add constraint project_request_rate_limits_day_count_nonnegative check (day_count >= 0);

create index if not exists project_request_rate_limits_day_idx
  on public.project_request_rate_limits (day_started_at);

alter table public.project_requests
  drop constraint if exists project_requests_details_preview_id_format;
alter table public.project_requests
  add constraint project_requests_details_preview_id_format check (
    not (details ? 'previewId')
    or details->'previewId' = '""'::jsonb
    or (
      jsonb_typeof(details->'previewId') = 'string'
      and details->>'previewId' ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
    )
  );

create table if not exists public.preview_runs (
  id uuid primary key default gen_random_uuid(),
  idea text not null,
  language varchar(2) not null default 'en',
  title text not null default '',
  summary text not null default '',
  analysis jsonb not null default '{}'::jsonb,
  files jsonb not null,
  change_summary text not null default '',
  ip_hash varchar(64) not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '30 days'),
  constraint preview_runs_idea_length check (char_length(idea) between 1 and 600),
  constraint preview_runs_language_check check (language in ('ar', 'en')),
  constraint preview_runs_title_length check (char_length(title) <= 120),
  constraint preview_runs_summary_length check (char_length(summary) <= 2000),
  constraint preview_runs_change_summary_length check (char_length(change_summary) <= 1000),
  constraint preview_runs_analysis_object check (jsonb_typeof(analysis) = 'object'),
  constraint preview_runs_files_array check (
    jsonb_typeof(files) = 'array' and jsonb_array_length(files) between 1 and 8
  ),
  constraint preview_runs_ip_hash_format check (ip_hash ~ '^[a-f0-9]{64}$'),
  constraint preview_runs_expiry_window check (
    expires_at > created_at and expires_at <= created_at + interval '31 days'
  )
);

create index if not exists preview_runs_created_idx
  on public.preview_runs (created_at desc);
create index if not exists preview_runs_expires_idx
  on public.preview_runs (expires_at);
create index if not exists preview_runs_ip_hash_idx
  on public.preview_runs (ip_hash, created_at desc);

alter table public.preview_runs enable row level security;
alter table public.preview_runs force row level security;
drop policy if exists "Admins read preview runs" on public.preview_runs;
create policy "Admins read preview runs" on public.preview_runs
  for select to authenticated
  using (public.has_role(auth.uid(), 'admin') and expires_at > now());

revoke all on public.preview_runs from public, anon, authenticated;
grant select on public.preview_runs to authenticated;
grant all on public.preview_runs to service_role;

revoke all on public.project_request_rate_limits from public, anon, authenticated;
grant select on public.project_request_rate_limits to service_role;

create or replace function public.consume_preview_rate_limit(
  _ip_hash text,
  _hour_limit integer default 12,
  _day_limit integer default 40,
  _global_key text default 'preview-global',
  _global_limit integer default 100
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  now_utc timestamptz := now();
  ip_row public.project_request_rate_limits%rowtype;
  global_row public.project_request_rate_limits%rowtype;
  hourly_remaining integer;
  daily_remaining integer;
  global_remaining integer;
  remaining integer;
  reason text := null;
  allowed boolean := false;
begin
  if _ip_hash is null or _ip_hash !~ '^[a-f0-9]{64}$' then
    raise exception 'Invalid rate-limit key';
  end if;
  if _global_key is null or char_length(_global_key) < 1 or char_length(_global_key) > 64 then
    raise exception 'Invalid global rate-limit key';
  end if;
  if _hour_limit is null or _day_limit is null or _global_limit is null
    or _hour_limit < 1 or _hour_limit > 1000
    or _day_limit < 1 or _day_limit > 10000
    or _global_limit < 1 or _global_limit > 100000 then
    raise exception 'Invalid generation limit';
  end if;

  delete from public.project_request_rate_limits
  where last_request_at < now_utc - interval '3 days';

  insert into public.project_request_rate_limits as limits (
    ip_hash, window_started_at, request_count, day_started_at, day_count,
    last_request_at, created_at, updated_at
  )
  values (_global_key, now_utc, 0, now_utc, 0, now_utc, now_utc, now_utc)
  on conflict (ip_hash) do update set
    window_started_at = case
      when limits.window_started_at <= now_utc - interval '1 hour' then now_utc
      else limits.window_started_at
    end,
    request_count = case
      when limits.window_started_at <= now_utc - interval '1 hour' then 0
      else limits.request_count
    end,
    day_started_at = case
      when limits.day_started_at <= now_utc - interval '1 day' then now_utc
      else limits.day_started_at
    end,
    day_count = case
      when limits.day_started_at <= now_utc - interval '1 day' then 0
      else limits.day_count
    end,
    updated_at = now_utc
  returning * into global_row;

  insert into public.project_request_rate_limits as limits (
    ip_hash, window_started_at, request_count, day_started_at, day_count,
    last_request_at, created_at, updated_at
  )
  values (_ip_hash, now_utc, 0, now_utc, 0, now_utc, now_utc, now_utc)
  on conflict (ip_hash) do update set
    window_started_at = case
      when limits.window_started_at <= now_utc - interval '1 hour' then now_utc
      else limits.window_started_at
    end,
    request_count = case
      when limits.window_started_at <= now_utc - interval '1 hour' then 0
      else limits.request_count
    end,
    day_started_at = case
      when limits.day_started_at <= now_utc - interval '1 day' then now_utc
      else limits.day_started_at
    end,
    day_count = case
      when limits.day_started_at <= now_utc - interval '1 day' then 0
      else limits.day_count
    end,
    updated_at = now_utc
  returning * into ip_row;

  hourly_remaining := greatest(_hour_limit - ip_row.request_count, 0);
  daily_remaining := greatest(_day_limit - ip_row.day_count, 0);
  global_remaining := greatest(_global_limit - global_row.day_count, 0);

  if ip_row.day_count >= _day_limit then
    reason := 'day';
  elsif ip_row.request_count >= _hour_limit then
    reason := 'hour';
  elsif global_row.day_count >= _global_limit then
    reason := 'global';
  else
    allowed := true;
  end if;

  if allowed then
    update public.project_request_rate_limits
    set request_count = request_count + 1,
        day_count = day_count + 1,
        last_request_at = now_utc,
        updated_at = now_utc
    where ip_hash = _ip_hash
    returning * into ip_row;

    update public.project_request_rate_limits
    set request_count = request_count + 1,
        day_count = day_count + 1,
        last_request_at = now_utc,
        updated_at = now_utc
    where ip_hash = _global_key
    returning * into global_row;

    hourly_remaining := greatest(_hour_limit - ip_row.request_count, 0);
    daily_remaining := greatest(_day_limit - ip_row.day_count, 0);
    global_remaining := greatest(_global_limit - global_row.day_count, 0);
  else
    update public.project_request_rate_limits
    set last_request_at = now_utc,
        updated_at = now_utc
    where ip_hash in (_ip_hash, _global_key);
  end if;

  remaining := least(hourly_remaining, daily_remaining, global_remaining);

  return jsonb_build_object(
    'allowed', allowed,
    'reason', reason,
    'remaining', remaining,
    'hourlyRemaining', hourly_remaining,
    'dailyRemaining', daily_remaining,
    'globalRemaining', global_remaining
  );
end;
$$;

revoke all on function public.consume_preview_rate_limit(text, integer, integer, text, integer)
  from public, anon, authenticated;
grant execute on function public.consume_preview_rate_limit(text, integer, integer, text, integer)
  to service_role;

commit;

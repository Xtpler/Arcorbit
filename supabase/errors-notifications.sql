begin;

create extension if not exists pgcrypto;

create table if not exists public.error_log_rate_limits (
  ip_hash varchar(64) primary key check (ip_hash ~ '^[a-f0-9]{64}$'),
  window_started_at timestamptz not null default now(),
  request_count integer not null default 0 check (request_count >= 0),
  updated_at timestamptz not null default now()
);

drop trigger if exists set_updated_at on public.error_log_rate_limits;
create trigger set_updated_at before update on public.error_log_rate_limits
  for each row execute function public.set_updated_at();

alter table public.error_logs enable row level security;
alter table public.error_logs force row level security;
alter table public.error_log_rate_limits enable row level security;
alter table public.error_log_rate_limits force row level security;

drop policy if exists "Runtime errors can be reported" on public.error_logs;
create policy "Runtime errors can be reported" on public.error_logs
  for insert to anon, authenticated with check (
    char_length(route) between 1 and 200 and
    char_length(message) between 1 and 300 and
    ref_code ~ '^ERR-[A-F0-9]{6}$' and
    char_length(user_agent) <= 300
  );
drop policy if exists "Admins read runtime errors" on public.error_logs;
create policy "Admins read runtime errors" on public.error_logs
  for select to authenticated using (public.has_role(auth.uid(), 'admin'));
drop policy if exists "Admins resolve runtime errors" on public.error_logs;
create policy "Admins resolve runtime errors" on public.error_logs
  for update to authenticated using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));

revoke all on public.error_logs, public.error_log_rate_limits
  from public, anon, authenticated;
grant insert on public.error_logs to anon, authenticated;
grant select, update on public.error_logs to authenticated;

create or replace function public.limit_error_log_rate()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  request_headers jsonb := '{}'::jsonb;
  source_ip text;
  hashed_ip text;
  current_count integer;
begin
  begin
    request_headers := coalesce(
      nullif(current_setting('request.headers', true), '')::jsonb,
      '{}'::jsonb
    );
  exception when others then
    request_headers := '{}'::jsonb;
  end;

  source_ip := coalesce(
    nullif(request_headers ->> 'cf-connecting-ip', ''),
    nullif(split_part(request_headers ->> 'x-forwarded-for', ',', 1), ''),
    'unavailable'
  );
  hashed_ip := encode(sha256(convert_to(source_ip, 'UTF8')), 'hex');

  insert into public.error_log_rate_limits (ip_hash, window_started_at, request_count)
  values (hashed_ip, now(), 1)
  on conflict (ip_hash) do update
  set
    request_count = case
      when public.error_log_rate_limits.window_started_at <= now() - interval '1 hour' then 1
      else public.error_log_rate_limits.request_count + 1
    end,
    window_started_at = case
      when public.error_log_rate_limits.window_started_at <= now() - interval '1 hour' then now()
      else public.error_log_rate_limits.window_started_at
    end,
    updated_at = now()
  returning request_count into current_count;

  if current_count > 20 then
    raise exception 'Runtime error report limit exceeded'
      using errcode = 'P0001';
  end if;

  return new;
end;
$$;

revoke all on function public.limit_error_log_rate() from public, anon, authenticated;
drop trigger if exists limit_error_log_rate on public.error_logs;
create trigger limit_error_log_rate
  before insert on public.error_logs
  for each row execute function public.limit_error_log_rate();

alter table public.notifications add column if not exists recipient_id uuid references auth.users (id) on delete cascade;
alter table public.notifications add column if not exists type text not null default 'general';
alter table public.notifications add column if not exists title_ar varchar(200) not null default '';
alter table public.notifications add column if not exists title_en varchar(200) not null default '';
alter table public.notifications add column if not exists link varchar(500);
update public.notifications set recipient_id = user_id where recipient_id is null;
update public.notifications set title_en = left(title, 200) where title_en = '' and title <> '';
alter table public.notifications alter column recipient_id set not null;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'notifications_type_check'
      and conrelid = 'public.notifications'::regclass
  ) then
    alter table public.notifications add constraint notifications_type_check check (
      type in (
        'general', 'new_request', 'new_idea', 'new_message', 'new_client',
        'error_spike', 'project_update', 'milestone_completed'
      )
    );
  end if;
  if not exists (
    select 1 from pg_constraint
    where conname = 'notifications_link_format'
      and conrelid = 'public.notifications'::regclass
  ) then
    alter table public.notifications add constraint notifications_link_format check (
      link is null or (char_length(link) <= 500 and link like '/%' and link not like '//%')
    );
  end if;
  if not exists (
    select 1 from pg_constraint
    where conname = 'notifications_titles_length'
      and conrelid = 'public.notifications'::regclass
  ) then
    alter table public.notifications add constraint notifications_titles_length check (
      char_length(title_ar) <= 200 and char_length(title_en) <= 200
    );
  end if;
end; $$;
create index if not exists notifications_recipient_created_idx
  on public.notifications (recipient_id, created_at desc);
create index if not exists notifications_recipient_unread_idx
  on public.notifications (recipient_id, created_at desc)
  where read_at is null;

alter table public.notifications enable row level security;
alter table public.notifications force row level security;
drop policy if exists "Admins manage notifications" on public.notifications;
drop policy if exists "Users read own notifications" on public.notifications;
create policy "Users read own notifications" on public.notifications
  for select to authenticated using (recipient_id = auth.uid());
drop policy if exists "Users update own notifications" on public.notifications;
create policy "Users update own notifications" on public.notifications
  for update to authenticated using (recipient_id = auth.uid())
  with check (recipient_id = auth.uid());
revoke all on public.notifications from public, anon, authenticated;
grant select, update on public.notifications to authenticated;

create or replace function public.notification_channel_enabled(_channel text)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select case
    when jsonb_typeof(value -> _channel) = 'boolean' then (value ->> _channel)::boolean
    else true
  end
  from public.site_settings
  where key = 'notification_channels'
  limit 1;
$$;

create or replace function public.enqueue_admin_notification(
  _type text,
  _title_ar text,
  _title_en text,
  _body text,
  _link text
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  admin_user_id uuid;
begin
  if not coalesce(public.notification_channel_enabled('in_app'), true) then
    return;
  end if;

  for admin_user_id in
    select user_id from public.user_roles where role = 'admin'
  loop
    insert into public.notifications (
      user_id, recipient_id, type, title, title_ar, title_en, body, link
    ) values (
      admin_user_id, admin_user_id, _type, _title_en,
      left(_title_ar, 200), left(_title_en, 200), left(_body, 500), _link
    );
  end loop;
end;
$$;

create or replace function public.notify_admins_new_project_request()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  perform public.enqueue_admin_notification(
    'new_request',
    'طلب مشروع جديد',
    'New project request',
    'ARCO-' || upper(left(new.id::text, 8)),
    '/admin?section=leads'
  );
  return new;
end;
$$;

create or replace function public.notify_admins_new_idea()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  perform public.enqueue_admin_notification(
    'new_idea',
    'فكرة مشروع جديدة',
    'New project idea',
    'IDEA-' || upper(left(new.id::text, 8)),
    '/admin?section=leads'
  );
  return new;
end;
$$;

create or replace function public.notify_new_message()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  client_user_id uuid;
begin
  if public.has_role(new.sender_id, 'admin') then
    select client_id into client_user_id
    from public.projects where id = new.project_id;
    if client_user_id is not null then
      insert into public.notifications (
        user_id, recipient_id, type, title, title_ar, title_en, body, link
      ) values (
        client_user_id, client_user_id, 'new_message', 'New project message',
        'رسالة جديدة عن مشروعك', 'New message about your project',
        'An update is waiting in your project space.',
        '/portal/projects/' || new.project_id::text
      );
    end if;
  else
    perform public.enqueue_admin_notification(
      'new_message',
      'رسالة جديدة من عميل',
      'New client message',
      'A client sent a project message.',
      '/admin?section=messages'
    );
  end if;
  return new;
end;
$$;

create or replace function public.notify_admins_new_client()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  perform public.enqueue_admin_notification(
    'new_client',
    'تم إنشاء حساب عميل',
    'New client account',
    'A new client profile is ready.',
    '/admin?section=clients'
  );
  return new;
end;
$$;

create or replace function public.notify_client_project_status()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if new.status is distinct from old.status then
    if public.notification_channel_enabled('in_app') then
      insert into public.notifications (
        user_id, recipient_id, type, title, title_ar, title_en, body, link
      ) values (
        new.client_id, new.client_id, 'project_update', 'Project status updated',
        'تم تحديث حالة مشروعك', 'Your project status was updated',
        'Open your project space to see the latest update.',
        '/portal/projects/' || new.id::text
      );
    end if;
  end if;
  return new;
end;
$$;

create or replace function public.notify_client_milestone_complete()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  client_user_id uuid;
begin
  if new.completed_at is not null and old.completed_at is null then
    select client_id into client_user_id
    from public.projects where id = new.project_id;
    if client_user_id is not null and public.notification_channel_enabled('in_app') then
      insert into public.notifications (
        user_id, recipient_id, type, title, title_ar, title_en, body, link
      ) values (
        client_user_id, client_user_id, 'milestone_completed', 'Milestone completed',
        'اكتملت مرحلة من مشروعك', 'A project milestone is complete',
        'A milestone in your project has been completed.',
        '/portal/projects/' || new.project_id::text
      );
    end if;
  end if;
  return new;
end;
$$;

create or replace function public.notify_admins_error_spike()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  recent_errors integer;
begin
  select count(*) into recent_errors
  from public.error_logs
  where created_at >= now() - interval '10 minutes';

  if recent_errors >= 5 and not exists (
    select 1 from public.notifications
    where type = 'error_spike'
      and created_at >= now() - interval '15 minutes'
  ) then
    perform public.enqueue_admin_notification(
      'error_spike',
      'ارتفاع في الأخطاء المسجلة',
      'Runtime error spike',
      'Several runtime errors were reported recently.',
      '/admin?section=errors'
    );
  end if;
  return new;
end;
$$;

create or replace function public.admin_create_client_notification(
  _recipient_id uuid,
  _title text,
  _body text,
  _link text
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if not public.has_role(auth.uid(), 'admin') then
    raise exception 'Administrator access is required' using errcode = '42501';
  end if;
  if _recipient_id is null
    or nullif(btrim(_title), '') is null
    or nullif(btrim(_body), '') is null
    or char_length(btrim(_title)) not between 1 and 200
    or char_length(btrim(_body)) not between 1 and 1000
    or not public.has_role(_recipient_id, 'client')
    or _link is null
    or not exists (
      select 1
      from public.projects
      where client_id = _recipient_id
        and _link = '/portal/projects/' || id::text
    )
  then
    raise exception 'Invalid notification fields' using errcode = '22023';
  end if;

  insert into public.notifications (
    user_id, recipient_id, type, title, title_ar, title_en, body, link
  ) values (
    _recipient_id, _recipient_id, 'project_update', btrim(_title),
    left(btrim(_title), 200), left(btrim(_title), 200), btrim(_body), _link
  );
end;
$$;

revoke all on function public.notification_channel_enabled(text) from public, anon, authenticated;
revoke all on function public.enqueue_admin_notification(text, text, text, text, text) from public, anon, authenticated;
revoke all on function public.notify_admins_new_project_request() from public, anon, authenticated;
revoke all on function public.notify_admins_new_idea() from public, anon, authenticated;
revoke all on function public.notify_new_message() from public, anon, authenticated;
revoke all on function public.notify_admins_new_client() from public, anon, authenticated;
revoke all on function public.notify_client_project_status() from public, anon, authenticated;
revoke all on function public.notify_client_milestone_complete() from public, anon, authenticated;
revoke all on function public.notify_admins_error_spike() from public, anon, authenticated;
revoke all on function public.admin_create_client_notification(uuid, text, text, text) from public, anon, authenticated;
grant execute on function public.admin_create_client_notification(uuid, text, text, text) to authenticated;

drop trigger if exists notify_admins_project_request on public.project_requests;
create trigger notify_admins_project_request after insert on public.project_requests
  for each row execute function public.notify_admins_new_project_request();
drop trigger if exists notify_admins_idea_submission on public.idea_submissions;
create trigger notify_admins_idea_submission after insert on public.idea_submissions
  for each row execute function public.notify_admins_new_idea();
drop trigger if exists notify_project_message on public.messages;
create trigger notify_project_message after insert on public.messages
  for each row execute function public.notify_new_message();
drop trigger if exists notify_admins_new_profile on public.profiles;
create trigger notify_admins_new_profile after insert on public.profiles
  for each row execute function public.notify_admins_new_client();
drop trigger if exists notify_client_project_status on public.projects;
create trigger notify_client_project_status after update of status on public.projects
  for each row execute function public.notify_client_project_status();
drop trigger if exists notify_client_milestone_complete on public.project_milestones;
create trigger notify_client_milestone_complete after update of completed_at on public.project_milestones
  for each row execute function public.notify_client_milestone_complete();
drop trigger if exists notify_admins_error_spike on public.error_logs;
create trigger notify_admins_error_spike after insert on public.error_logs
  for each row execute function public.notify_admins_error_spike();

do $$
declare
  table_name text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach table_name in array array[
      'notifications', 'project_requests', 'idea_submissions', 'project_milestones'
    ]
    loop
      if not exists (
        select 1 from pg_publication_tables
        where pubname = 'supabase_realtime' and schemaname = 'public'
          and tablename = table_name
      ) then
        execute format('alter publication supabase_realtime add table public.%I', table_name);
      end if;
    end loop;
  end if;
end; $$;
do $$
begin
  if to_regclass('cron.job') is not null
    and not exists (select 1 from cron.job where jobname = 'arcorbit-error-log-cleanup')
  then
    perform cron.schedule(
      'arcorbit-error-log-cleanup',
      '41 * * * *',
      'delete from public.error_logs where created_at < now() - interval ''90 days'''
    );
  end if;
  if to_regclass('cron.job') is not null
    and not exists (select 1 from cron.job where jobname = 'arcorbit-error-rate-cleanup')
  then
    perform cron.schedule(
      'arcorbit-error-rate-cleanup',
      '42 * * * *',
      'delete from public.error_log_rate_limits where window_started_at < now() - interval ''2 days'''
    );
  end if;
end; $$;
commit;

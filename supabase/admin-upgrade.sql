begin;

create extension if not exists pgcrypto;

-- Ensure base tables exist even on databases that only ran setup.sql.
create table if not exists public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  name varchar(120) not null,
  contact varchar(254) not null,
  subject varchar(160) not null,
  message text not null,
  spam boolean not null default false,
  handled_at timestamptz,
  handled_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.error_logs (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  route text not null default '/',
  message text not null default '',
  ref_code text not null default '',
  user_agent text not null default '',
  resolved boolean not null default false
);

create table if not exists public.audit_log (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users (id) on delete set null,
  table_name text not null,
  action text not null check (action in ('INSERT', 'UPDATE', 'DELETE')),
  record_id text,
  changed_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

alter table public.contact_messages add column if not exists spam boolean not null default false;
alter table public.contact_messages add column if not exists handled_at timestamptz;
alter table public.contact_messages add column if not exists handled_by uuid references auth.users (id) on delete set null;

create table if not exists public.request_notes (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.project_requests (id) on delete cascade,
  author_id uuid references auth.users (id) on delete set null,
  body text not null check (char_length(btrim(body)) between 1 and 3000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.request_quotes (
  request_id uuid primary key references public.project_requests (id) on delete cascade,
  quote_text text not null default '',
  amount numeric(12, 2),
  currency varchar(3) not null default 'USD',
  sent_at timestamptz,
  updated_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint request_quotes_text_length check (char_length(quote_text) <= 4000),
  constraint request_quotes_amount_check check (amount is null or (amount >= 0 and amount <= 100000000)),
  constraint request_quotes_currency_format check (currency ~ '^[A-Z]{3}$')
);

create table if not exists public.request_status_history (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.project_requests (id) on delete cascade,
  changed_by uuid references auth.users (id) on delete set null,
  from_status text,
  to_status text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.client_notes (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.profiles (id) on delete cascade,
  author_id uuid references auth.users (id) on delete set null,
  body text not null check (char_length(btrim(body)) between 1 and 3000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.notification_preferences (
  user_id uuid primary key references auth.users (id) on delete cascade,
  sound_enabled boolean not null default false,
  browser_enabled boolean not null default false,
  in_app boolean not null default true,
  telegram boolean not null default true,
  webhook boolean not null default true,
  email boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.notification_deliveries (
  id uuid primary key default gen_random_uuid(),
  channel text not null check (channel in ('in_app', 'telegram', 'webhook', 'email')),
  status text not null check (status in ('sent', 'failed', 'skipped')),
  error_code varchar(80),
  context varchar(80),
  created_at timestamptz not null default now()
);

alter table public.project_requests add column if not exists quote_amount numeric(12, 2);
alter table public.project_requests add column if not exists quote_sent_at timestamptz;
alter table public.project_requests add column if not exists terms_version varchar(40);
alter table public.project_requests add column if not exists consent_at timestamptz;
alter table public.project_requests add column if not exists converted_project_id uuid references public.projects (id) on delete set null;

alter table public.projects add column if not exists progress integer not null default 0;
alter table public.messages add column if not exists admin_read_at timestamptz;
alter table public.testimonials add column if not exists is_verified_real boolean not null default false;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'projects_progress_range' and conrelid = 'public.projects'::regclass
  ) then
    alter table public.projects add constraint projects_progress_range check (progress between 0 and 100);
  end if;
  if not exists (
    select 1 from pg_constraint
    where conname = 'project_requests_quote_amount_check' and conrelid = 'public.project_requests'::regclass
  ) then
    alter table public.project_requests add constraint project_requests_quote_amount_check check (
      quote_amount is null or (quote_amount >= 0 and quote_amount <= 100000000)
    );
  end if;
end; $$;

create index if not exists request_notes_request_created_idx
  on public.request_notes (request_id, created_at desc);
create index if not exists request_status_history_request_created_idx
  on public.request_status_history (request_id, created_at desc);
create index if not exists client_notes_client_created_idx
  on public.client_notes (client_id, created_at desc);
create index if not exists contact_messages_created_idx
  on public.contact_messages (created_at desc);
create index if not exists contact_messages_state_idx
  on public.contact_messages (handled_at, spam, created_at desc);
create index if not exists messages_admin_unread_idx
  on public.messages (project_id, created_at desc)
  where admin_read_at is null;
create index if not exists notification_deliveries_created_idx
  on public.notification_deliveries (created_at desc);
create index if not exists error_logs_group_idx
  on public.error_logs (route, message, created_at desc);

-- Notification columns and expanded types (keeps legacy notification types valid).
alter table public.notifications add column if not exists recipient_id uuid references auth.users (id) on delete cascade;
alter table public.notifications add column if not exists type text not null default 'general';
alter table public.notifications add column if not exists title_ar varchar(200) not null default '';
alter table public.notifications add column if not exists title_en varchar(200) not null default '';
alter table public.notifications add column if not exists link varchar(500);
update public.notifications set recipient_id = user_id where recipient_id is null;
update public.notifications set title_en = left(title, 200) where title_en = '' and title <> '';
alter table public.notifications alter column recipient_id set not null;

alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications add constraint notifications_type_check check (
  type in (
    'general', 'new_request', 'new_idea', 'new_message', 'new_client',
    'contact_message', 'project_approved', 'system_error', 'error_spike',
    'project_update', 'milestone_completed'
  )
);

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
    select distinct user_id from public.user_roles where role = 'admin'
  loop
    insert into public.notifications (
      user_id, recipient_id, type, title, title_ar, title_en, body, link
    ) values (
      admin_user_id, admin_user_id, _type, left(_title_en, 200),
      left(_title_ar, 200), left(_title_en, 200), left(_body, 500), _link
    );
  end loop;
end;
$$;

create or replace function public.log_project_request_status()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.request_status_history (request_id, changed_by, from_status, to_status)
    values (new.id, auth.uid(), null, new.status::text);
  elsif new.status is distinct from old.status then
    insert into public.request_status_history (request_id, changed_by, from_status, to_status)
    values (new.id, auth.uid(), old.status::text, new.status::text);
  end if;
  return new;
end;
$$;

create or replace function public.notify_admins_contact_message()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if coalesce(new.spam, false) then
    return new;
  end if;
  perform public.enqueue_admin_notification(
    'contact_message',
    'رسالة تواصل جديدة',
    'New contact message',
    'CONTACT-' || upper(left(new.id::text, 8)) || ' — ' || left(new.subject, 120),
    '/admin?section=contact_messages'
  );
  return new;
end;
$$;

create or replace function public.notify_admins_project_approved()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if new.approved_at is not null and old.approved_at is null then
    if public.has_role(new.client_id, 'admin') then
      perform public.enqueue_admin_notification(
        'project_approved',
        'تم اعتماد مشروع',
        'Project approved',
        left(new.title, 160),
        '/admin?section=projects'
      );
    elsif coalesce(public.notification_channel_enabled('in_app'), true) then
      insert into public.notifications (
        user_id, recipient_id, type, title, title_ar, title_en, body, link
      ) values (
        new.client_id, new.client_id, 'project_approved', 'Project approved',
        'تم اعتماد مشروعك', 'Your project was approved',
        'Your project plan has been approved. Open your project space for details.',
        '/portal/projects/' || new.id::text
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
    where type in ('system_error', 'error_spike')
      and created_at >= now() - interval '15 minutes'
  ) then
    perform public.enqueue_admin_notification(
      'system_error',
      'ارتفاع في الأخطاء المسجلة',
      'Runtime error spike',
      'Several runtime errors were reported recently.',
      '/admin?section=errors'
    );
  end if;
  return new;
end;
$$;

revoke all on function public.notification_channel_enabled(text) from public, anon, authenticated;
revoke all on function public.enqueue_admin_notification(text, text, text, text, text) from public, anon, authenticated;
revoke all on function public.log_project_request_status() from public, anon, authenticated;
revoke all on function public.notify_admins_contact_message() from public, anon, authenticated;
revoke all on function public.notify_admins_project_approved() from public, anon, authenticated;
revoke all on function public.notify_admins_error_spike() from public, anon, authenticated;

-- updated_at triggers for the new tables.
do $$
declare
  target_table text;
begin
  foreach target_table in array array[
    'contact_messages', 'request_notes', 'request_quotes', 'client_notes',
    'notification_preferences'
  ]
  loop
    execute format('drop trigger if exists set_updated_at on public.%I', target_table);
    execute format(
      'create trigger set_updated_at before update on public.%I for each row execute function public.set_updated_at()',
      target_table
    );
  end loop;
end; $$;

drop trigger if exists log_project_request_status on public.project_requests;
create trigger log_project_request_status
  after insert or update of status on public.project_requests
  for each row execute function public.log_project_request_status();

drop trigger if exists notify_admins_contact_message on public.contact_messages;
create trigger notify_admins_contact_message
  after insert on public.contact_messages
  for each row execute function public.notify_admins_contact_message();

drop trigger if exists notify_admins_project_approved on public.projects;
create trigger notify_admins_project_approved
  after update of approved_at on public.projects
  for each row execute function public.notify_admins_project_approved();

drop trigger if exists notify_admins_error_spike on public.error_logs;
create trigger notify_admins_error_spike
  after insert on public.error_logs
  for each row execute function public.notify_admins_error_spike();

-- Row level security: every new admin surface is gated through public.has_role.
alter table public.contact_messages enable row level security;
alter table public.contact_messages force row level security;
alter table public.error_logs enable row level security;
alter table public.error_logs force row level security;
alter table public.audit_log enable row level security;
alter table public.audit_log force row level security;
alter table public.request_notes enable row level security;
alter table public.request_notes force row level security;
alter table public.request_quotes enable row level security;
alter table public.request_quotes force row level security;
alter table public.request_status_history enable row level security;
alter table public.request_status_history force row level security;
alter table public.client_notes enable row level security;
alter table public.client_notes force row level security;
alter table public.notification_preferences enable row level security;
alter table public.notification_preferences force row level security;
alter table public.notification_deliveries enable row level security;
alter table public.notification_deliveries force row level security;
alter table public.testimonials enable row level security;
alter table public.testimonials force row level security;

drop policy if exists "Admins manage contact messages" on public.contact_messages;
create policy "Admins manage contact messages" on public.contact_messages
  for all to authenticated
  using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));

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
  for update to authenticated
  using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));

drop policy if exists "Admins read audit log" on public.audit_log;
create policy "Admins read audit log" on public.audit_log
  for select to authenticated using (public.has_role(auth.uid(), 'admin'));

drop policy if exists "Admins manage request notes" on public.request_notes;
create policy "Admins manage request notes" on public.request_notes
  for all to authenticated
  using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));

drop policy if exists "Admins manage request quotes" on public.request_quotes;
create policy "Admins manage request quotes" on public.request_quotes
  for all to authenticated
  using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));

drop policy if exists "Admins read request status history" on public.request_status_history;
create policy "Admins read request status history" on public.request_status_history
  for select to authenticated using (public.has_role(auth.uid(), 'admin'));

drop policy if exists "Admins manage client notes" on public.client_notes;
create policy "Admins manage client notes" on public.client_notes
  for all to authenticated
  using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));

drop policy if exists "Admins manage own notification preferences" on public.notification_preferences;
create policy "Admins manage own notification preferences" on public.notification_preferences
  for all to authenticated
  using (user_id = auth.uid() and public.has_role(auth.uid(), 'admin'))
  with check (user_id = auth.uid() and public.has_role(auth.uid(), 'admin'));

drop policy if exists "Admins read notification deliveries" on public.notification_deliveries;
create policy "Admins read notification deliveries" on public.notification_deliveries
  for select to authenticated using (public.has_role(auth.uid(), 'admin'));

drop policy if exists "Published testimonials are public" on public.testimonials;
create policy "Published testimonials are public" on public.testimonials
  for select to anon, authenticated using (is_published);
drop policy if exists "Admins manage testimonials" on public.testimonials;
create policy "Admins manage testimonials" on public.testimonials
  for all to authenticated
  using (public.has_role(auth.uid(), 'admin'))
  with check (
    public.has_role(auth.uid(), 'admin') and (
      not is_published or (
        btrim(coalesce(client_name_ar, '')) <> '' and
        btrim(coalesce(client_name_en, '')) <> '' and
        is_verified_real
      )
    )
  );

-- Table grants (RLS still restricts every row to admins).
revoke all on public.contact_messages, public.request_notes, public.request_quotes,
  public.request_status_history, public.client_notes, public.notification_preferences,
  public.notification_deliveries
  from public, anon, authenticated;

grant select, update, delete on public.contact_messages to authenticated;
grant select, insert, update, delete on public.request_notes, public.request_quotes,
  public.client_notes, public.notification_preferences to authenticated;
grant select on public.request_status_history, public.notification_deliveries to authenticated;
grant select on public.audit_log to authenticated;
grant insert on public.error_logs to anon, authenticated;
grant select, update on public.error_logs to authenticated;

do $$
begin
  if to_regclass('public.testimonials') is not null then
    grant select on public.testimonials to anon, authenticated;
  end if;
end; $$;

do $$
declare
  table_name text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach table_name in array array['notifications', 'contact_messages', 'request_status_history']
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

commit;

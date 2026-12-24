create extension if not exists pgcrypto;

do $$
begin
  create type public.app_role as enum ('admin', 'client');
exception
  when duplicate_object then null;
end
$$;

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name varchar(120),
  email varchar(254),
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  role public.app_role not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, role)
);

create table if not exists public.services (
  id uuid primary key default gen_random_uuid(),
  title_ar text not null,
  title_en text not null,
  description_ar text not null,
  description_en text not null,
  slug text not null unique,
  is_published boolean not null default false,
  sort_order integer not null default 0,
  features_ar text[] not null default '{}',
  features_en text[] not null default '{}',
  technologies_ar text[] not null default '{}',
  technologies_en text[] not null default '{}',
  timeline_ar text not null default '',
  timeline_en text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.portfolio_items (
  id uuid primary key default gen_random_uuid(),
  title_ar text not null,
  title_en text not null,
  description_ar text not null,
  description_en text not null,
  slug text not null unique,
  is_published boolean not null default false,
  sort_order integer not null default 0,
  image_url text,
  project_url text,
  category_ar text,
  category_en text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.packages (
  id uuid primary key default gen_random_uuid(),
  title_ar text not null,
  title_en text not null,
  description_ar text not null,
  description_en text not null,
  slug text not null unique,
  is_published boolean not null default false,
  sort_order integer not null default 0,
  features_ar text[] not null default '{}',
  features_en text[] not null default '{}',
  price_label_ar text not null default '',
  price_label_en text not null default '',
  duration_ar text not null default '',
  duration_en text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.project_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete set null,
  name varchar(120) not null,
  email varchar(254),
  phone varchar(40),
  whatsapp varchar(40),
  telegram varchar(40),
  service varchar(80),
  features text[] not null default '{}',
  budget varchar(24),
  scope jsonb not null default '{}'::jsonb,
  tech_choice jsonb not null default '{}'::jsonb,
  timeline jsonb not null default '{}'::jsonb,
  details jsonb not null default '{}'::jsonb,
  quote varchar(1000),
  idea text not null,
  rate_limit_email_hash varchar(64),
  rate_limit_ip_hash varchar(64),
  package varchar(80),
  attachment_path text,
  message varchar(2000),
  status varchar(24) not null default 'new',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint project_requests_name_length check (char_length(name) between 1 and 120),
  constraint project_requests_email_length check (email is null or char_length(email) between 3 and 254),
  constraint project_requests_phone_length check (phone is null or char_length(phone) <= 40),
  constraint project_requests_whatsapp_length check (whatsapp is null or char_length(whatsapp) <= 40),
  constraint project_requests_telegram_length check (telegram is null or char_length(telegram) <= 40),
  constraint project_requests_service_length check (service is null or char_length(service) <= 80),
  constraint project_requests_features_limit check (cardinality(features) <= 12),
  constraint project_requests_scope_object check (jsonb_typeof(scope) = 'object'),
  constraint project_requests_tech_choice_object check (jsonb_typeof(tech_choice) = 'object'),
  constraint project_requests_timeline_object check (jsonb_typeof(timeline) = 'object'),
  constraint project_requests_details_object check (jsonb_typeof(details) = 'object'),
  constraint project_requests_details_description_length check (
    not (details ? 'description')
    or (
      jsonb_typeof(details->'description') = 'string'
      and char_length(details->>'description') between 10 and 5000
    )
  ),
  constraint project_requests_details_references_limit check (
    not (details ? 'references')
    or case
      when jsonb_typeof(details->'references') = 'array'
        then jsonb_array_length(details->'references') <= 5
      else false
    end
  ),
  constraint project_requests_details_preview_id_format check (
    not (details ? 'previewId')
    or details->'previewId' = '""'::jsonb
    or (
      jsonb_typeof(details->'previewId') = 'string'
      and details->>'previewId' ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
    )
  ),
  constraint project_requests_quote_length check (quote is null or char_length(quote) <= 1000),
  constraint project_requests_idea_length check (char_length(idea) between 1 and 2000),
  constraint project_requests_package_length check (package is null or char_length(package) <= 80),
  constraint project_requests_message_length check (message is null or char_length(message) between 1 and 2000),
  constraint project_requests_rate_hashes check (
    (rate_limit_email_hash is null or rate_limit_email_hash ~ '^[a-f0-9]{64}$') and
    (rate_limit_ip_hash is null or rate_limit_ip_hash ~ '^[a-f0-9]{64}$')
  ),
  constraint project_requests_contact_method check (
    coalesce(nullif(btrim(email), ''), null) is not null
    or coalesce(nullif(btrim(phone), ''), null) is not null
    or coalesce(nullif(btrim(whatsapp), ''), null) is not null
    or coalesce(nullif(btrim(telegram), ''), null) is not null
  )
);

create table if not exists public.project_request_notes (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null unique references public.project_requests (id) on delete cascade,
  admin_id uuid not null references auth.users (id) on delete cascade,
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint project_request_notes_length check (char_length(notes) <= 3000)
);

create table if not exists public.idea_submissions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete set null,
  idea varchar(140) not null check (char_length(idea) between 1 and 140),
  template varchar(40),
  rate_limit_ip_hash varchar(64),
  status varchar(24) not null default 'new',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.project_requests add column if not exists rate_limit_email_hash varchar(64);
alter table public.project_requests add column if not exists rate_limit_ip_hash varchar(64);
alter table public.idea_submissions add column if not exists rate_limit_ip_hash varchar(64);

create table if not exists public.project_request_rate_limits (
  ip_hash varchar(64) primary key,
  window_started_at timestamptz not null default now(),
  request_count integer not null default 0,
  day_started_at timestamptz not null default now(),
  day_count integer not null default 0,
  last_request_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint project_request_rate_limits_count_nonnegative check (request_count >= 0),
  constraint project_request_rate_limits_day_count_nonnegative check (day_count >= 0)
);

alter table public.project_request_rate_limits
  add column if not exists day_started_at timestamptz not null default now();
alter table public.project_request_rate_limits
  add column if not exists day_count integer not null default 0;
alter table public.project_request_rate_limits
  drop constraint if exists project_request_rate_limits_day_count_nonnegative;
alter table public.project_request_rate_limits
  add constraint project_request_rate_limits_day_count_nonnegative check (day_count >= 0);

alter table public.project_requests add column if not exists whatsapp varchar(40);
alter table public.project_requests add column if not exists telegram varchar(40);
alter table public.project_requests add column if not exists budget varchar(24);
alter table public.project_requests add column if not exists attachment_path text;
alter table public.project_requests drop constraint if exists project_requests_timeline_valid;
do $$
declare
  timeline_data_type text;
begin
  select data_type into timeline_data_type
  from information_schema.columns
  where table_schema = 'public'
    and table_name = 'project_requests'
    and column_name = 'timeline';

  if timeline_data_type is not null and timeline_data_type <> 'jsonb' then
    execute 'alter table public.project_requests alter column timeline type jsonb using jsonb_build_object(''legacy'', timeline::text)';
  end if;
end
$$;
alter table public.project_requests add column if not exists scope jsonb not null default '{}'::jsonb;
alter table public.project_requests add column if not exists tech_choice jsonb not null default '{}'::jsonb;
alter table public.project_requests add column if not exists timeline jsonb not null default '{}'::jsonb;
alter table public.project_requests add column if not exists details jsonb not null default '{}'::jsonb;
alter table public.project_requests add column if not exists quote varchar(1000);
alter table public.project_requests
  alter column scope set default '{}'::jsonb,
  alter column scope set not null,
  alter column tech_choice set default '{}'::jsonb,
  alter column tech_choice set not null,
  alter column timeline set default '{}'::jsonb,
  alter column timeline set not null,
  alter column details set default '{}'::jsonb,
  alter column details set not null;
alter table public.profiles add column if not exists email varchar(254);
update public.profiles p
set email = u.email
from auth.users u
where p.id = u.id and p.email is distinct from u.email;
alter table public.project_requests alter column email drop not null;
alter table public.project_requests alter column idea type text using idea::text;
update public.project_requests
set idea = coalesce(nullif(btrim(idea), ''), nullif(btrim(message), ''), 'Project request')
where idea is null or btrim(idea) = '';
alter table public.project_requests alter column idea set not null;

alter table public.project_requests drop constraint if exists project_requests_name_check;
alter table public.project_requests drop constraint if exists project_requests_email_check;
alter table public.project_requests drop constraint if exists project_requests_phone_check;
alter table public.project_requests drop constraint if exists project_requests_service_check;
alter table public.project_requests drop constraint if exists project_requests_idea_check;
alter table public.project_requests drop constraint if exists project_requests_package_check;
alter table public.project_requests drop constraint if exists project_requests_message_check;
alter table public.project_requests drop constraint if exists project_requests_name_length;
alter table public.project_requests drop constraint if exists project_requests_email_length;
alter table public.project_requests drop constraint if exists project_requests_phone_length;
alter table public.project_requests drop constraint if exists project_requests_whatsapp_length;
alter table public.project_requests drop constraint if exists project_requests_telegram_length;
alter table public.project_requests drop constraint if exists project_requests_service_length;
alter table public.project_requests drop constraint if exists project_requests_features_limit;
alter table public.project_requests drop constraint if exists project_requests_budget_valid;
alter table public.project_requests drop constraint if exists project_requests_timeline_valid;
alter table public.project_requests drop constraint if exists project_requests_scope_object;
alter table public.project_requests drop constraint if exists project_requests_tech_choice_object;
alter table public.project_requests drop constraint if exists project_requests_timeline_object;
alter table public.project_requests drop constraint if exists project_requests_details_object;
alter table public.project_requests drop constraint if exists project_requests_details_description_length;
alter table public.project_requests drop constraint if exists project_requests_details_references_limit;
alter table public.project_requests drop constraint if exists project_requests_details_preview_id_format;
alter table public.project_requests drop constraint if exists project_requests_quote_length;
alter table public.project_requests drop constraint if exists project_requests_idea_length;
alter table public.project_requests drop constraint if exists project_requests_package_length;
alter table public.project_requests drop constraint if exists project_requests_message_length;
alter table public.project_requests drop constraint if exists project_requests_contact_method;
alter table public.project_requests
  add constraint project_requests_name_length check (char_length(name) between 1 and 120),
  add constraint project_requests_email_length check (email is null or char_length(email) between 3 and 254),
  add constraint project_requests_phone_length check (phone is null or char_length(phone) <= 40),
  add constraint project_requests_whatsapp_length check (whatsapp is null or char_length(whatsapp) <= 40),
  add constraint project_requests_telegram_length check (telegram is null or char_length(telegram) <= 40),
  add constraint project_requests_service_length check (service is null or char_length(service) <= 80),
  add constraint project_requests_features_limit check (cardinality(features) <= 12),
  add constraint project_requests_scope_object check (jsonb_typeof(scope) = 'object'),
  add constraint project_requests_tech_choice_object check (jsonb_typeof(tech_choice) = 'object'),
  add constraint project_requests_timeline_object check (jsonb_typeof(timeline) = 'object'),
  add constraint project_requests_details_object check (jsonb_typeof(details) = 'object'),
  add constraint project_requests_details_description_length check (
    not (details ? 'description')
    or (
      jsonb_typeof(details->'description') = 'string'
      and char_length(details->>'description') between 10 and 5000
    )
  ),
  add constraint project_requests_details_references_limit check (
    not (details ? 'references')
    or case
      when jsonb_typeof(details->'references') = 'array'
        then jsonb_array_length(details->'references') <= 5
      else false
    end
  ),
  add constraint project_requests_details_preview_id_format check (
    not (details ? 'previewId')
    or details->'previewId' = '""'::jsonb
    or (
      jsonb_typeof(details->'previewId') = 'string'
      and details->>'previewId' ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
    )
  ),
  add constraint project_requests_quote_length check (quote is null or char_length(quote) <= 1000),
  add constraint project_requests_idea_length check (char_length(idea) between 1 and 2000),
  add constraint project_requests_package_length check (package is null or char_length(package) <= 80),
  add constraint project_requests_message_length check (message is null or char_length(message) between 1 and 2000),
  add constraint project_requests_contact_method check (
    coalesce(nullif(btrim(email), ''), null) is not null
    or coalesce(nullif(btrim(phone), ''), null) is not null
    or coalesce(nullif(btrim(whatsapp), ''), null) is not null
    or coalesce(nullif(btrim(telegram), ''), null) is not null
  );

create index if not exists project_request_rate_limits_window_idx
  on public.project_request_rate_limits (window_started_at);
create index if not exists project_request_rate_limits_day_idx
  on public.project_request_rate_limits (day_started_at);

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  description text not null default '',
  status varchar(32) not null default 'planning',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.project_milestones (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  title text not null,
  description text not null default '',
  due_at timestamptz,
  completed_at timestamptz,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.project_files (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  storage_path text not null,
  file_name text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  sender_id uuid not null references auth.users (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 5000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.testimonials (
  id uuid primary key default gen_random_uuid(),
  title_ar text not null,
  title_en text not null,
  description_ar text not null,
  description_en text not null,
  slug text not null unique,
  is_published boolean not null default false,
  sort_order integer not null default 0,
  client_name_ar text not null,
  client_name_en text not null,
  role_ar text not null default '',
  role_en text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.blog_posts (
  id uuid primary key default gen_random_uuid(),
  title_ar text not null,
  title_en text not null,
  description_ar text not null,
  description_en text not null,
  slug text not null unique,
  is_published boolean not null default false,
  sort_order integer not null default 0,
  excerpt_ar text not null default '',
  excerpt_en text not null default '',
  content_ar text not null default '',
  content_en text not null default '',
  image_url text,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.blog_posts add column if not exists reading_time integer not null default 5;
alter table public.blog_posts add column if not exists category text not null default 'guides';
alter table public.blog_posts add column if not exists cover_seed text not null default '';
alter table public.blog_posts add column if not exists author text not null default 'Arcorbit';

create table if not exists public.site_settings (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  body text not null default '',
  read_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.user_roles
    where user_id = _user_id and role = _role
  );
$$;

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

create or replace function public.consume_project_request_rate_limit(_ip_hash text)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  current_count integer;
begin
  if _ip_hash !~ '^[a-f0-9]{64}$' then
    raise exception 'Invalid rate-limit key';
  end if;

  delete from public.project_request_rate_limits
  where window_started_at < now() - interval '2 days';

  insert into public.project_request_rate_limits as limits (
    ip_hash, window_started_at, request_count, last_request_at
  )
  values (_ip_hash, now(), 1, now())
  on conflict (ip_hash) do update set
    window_started_at = case
      when limits.window_started_at <= now() - interval '1 hour' then now()
      else limits.window_started_at
    end,
    request_count = case
      when limits.window_started_at <= now() - interval '1 hour' then 1
      else limits.request_count + 1
    end,
    last_request_at = now(),
    updated_at = now()
  returning request_count into current_count;

  return current_count <= 5;
end;
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.profiles (id, full_name, email)
  values (
    new.id,
    left(coalesce(new.raw_user_meta_data ->> 'full_name', ''), 120),
    new.email
  )
  on conflict (id) do update
  set full_name = excluded.full_name, email = excluded.email;
  insert into public.user_roles (user_id, role)
  values (new.id, 'client')
  on conflict (user_id, role) do nothing;
  return new;
end;
$$;

create or replace function public.sync_user_profile()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  update public.profiles
  set email = new.email,
      full_name = coalesce(
        nullif(left(new.raw_user_meta_data ->> 'full_name', 120), ''),
        full_name
      )
  where id = new.id;
  return new;
end;
$$;

create or replace function public.set_submission_owner()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is not null then
    new.user_id = auth.uid();
  end if;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

drop trigger if exists on_auth_user_profile_updated on auth.users;
create trigger on_auth_user_profile_updated
  after update of email, raw_user_meta_data on auth.users
  for each row execute function public.sync_user_profile();

drop trigger if exists set_project_request_owner on public.project_requests;
create trigger set_project_request_owner
  before insert on public.project_requests
  for each row execute function public.set_submission_owner();
drop trigger if exists set_idea_submission_owner on public.idea_submissions;
create trigger set_idea_submission_owner
  before insert on public.idea_submissions
  for each row execute function public.set_submission_owner();

do $$
declare
  table_name text;
begin
  foreach table_name in array array[
    'profiles', 'user_roles', 'services', 'portfolio_items', 'packages',
    'project_requests', 'idea_submissions', 'projects', 'project_milestones',
    'project_files', 'messages', 'testimonials', 'blog_posts', 'site_settings',
    'notifications', 'project_request_rate_limits', 'project_request_notes'
  ]
  loop
    execute format('drop trigger if exists set_updated_at on public.%I', table_name);
    execute format(
      'create trigger set_updated_at before update on public.%I for each row execute function public.set_updated_at()',
      table_name
    );
    execute format('alter table public.%I enable row level security', table_name);
  end loop;
end
$$;

drop policy if exists "Published services are public" on public.services;
create policy "Published services are public" on public.services
  for select to anon, authenticated using (is_published);
drop policy if exists "Admins manage services" on public.services;
create policy "Admins manage services" on public.services
  for all to authenticated using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));

drop policy if exists "Published portfolio is public" on public.portfolio_items;
create policy "Published portfolio is public" on public.portfolio_items
  for select to anon, authenticated using (is_published);
drop policy if exists "Admins manage portfolio" on public.portfolio_items;
create policy "Admins manage portfolio" on public.portfolio_items
  for all to authenticated using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));

drop policy if exists "Published packages are public" on public.packages;
create policy "Published packages are public" on public.packages
  for select to anon, authenticated using (is_published);
drop policy if exists "Admins manage packages" on public.packages;
create policy "Admins manage packages" on public.packages
  for all to authenticated using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));

drop policy if exists "Published testimonials are public" on public.testimonials;
create policy "Published testimonials are public" on public.testimonials
  for select to anon, authenticated using (is_published);
drop policy if exists "Admins manage testimonials" on public.testimonials;
create policy "Admins manage testimonials" on public.testimonials
  for all to authenticated using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));

drop policy if exists "Published blog posts are public" on public.blog_posts;
create policy "Published blog posts are public" on public.blog_posts
  for select to anon, authenticated using (is_published);
drop policy if exists "Admins manage blog posts" on public.blog_posts;
create policy "Admins manage blog posts" on public.blog_posts
  for all to authenticated using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));

drop policy if exists "Site settings are public" on public.site_settings;
create policy "Site settings are public" on public.site_settings
  for select to anon, authenticated using (true);
drop policy if exists "Admins manage site settings" on public.site_settings;
create policy "Admins manage site settings" on public.site_settings
  for all to authenticated using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));

drop policy if exists "Users read own profile" on public.profiles;
create policy "Users read own profile" on public.profiles
  for select to authenticated using (id = auth.uid());
drop policy if exists "Users update own profile" on public.profiles;
create policy "Users update own profile" on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
drop policy if exists "Admins manage profiles" on public.profiles;
create policy "Admins manage profiles" on public.profiles
  for all to authenticated using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));

drop policy if exists "Users read own roles" on public.user_roles;
create policy "Users read own roles" on public.user_roles
  for select to authenticated using (user_id = auth.uid());
drop policy if exists "Admins manage user roles" on public.user_roles;
create policy "Admins manage user roles" on public.user_roles
  for all to authenticated using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));

drop policy if exists "Anonymous project request insert" on public.project_requests;
drop policy if exists "Authenticated project request insert" on public.project_requests;
drop policy if exists "Users read own project requests" on public.project_requests;
create policy "Users read own project requests" on public.project_requests
  for select to authenticated using (user_id = auth.uid());
drop policy if exists "Admins manage project requests" on public.project_requests;
create policy "Admins manage project requests" on public.project_requests
  for all to authenticated using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));

drop policy if exists "Anonymous idea submission insert" on public.idea_submissions;
drop policy if exists "Authenticated idea submission insert" on public.idea_submissions;
create policy "Authenticated idea submission insert" on public.idea_submissions
  for insert to authenticated with check (user_id is null or user_id = auth.uid());
drop policy if exists "Users read own idea submissions" on public.idea_submissions;
create policy "Users read own idea submissions" on public.idea_submissions
  for select to authenticated using (user_id = auth.uid());
drop policy if exists "Admins manage idea submissions" on public.idea_submissions;
create policy "Admins manage idea submissions" on public.idea_submissions
  for all to authenticated using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));

drop policy if exists "Admins manage project request notes" on public.project_request_notes;
create policy "Admins manage project request notes" on public.project_request_notes
  for all to authenticated using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));

drop policy if exists "Clients manage own projects" on public.projects;
drop policy if exists "Clients read own projects" on public.projects;
create policy "Clients read own projects" on public.projects
  for select to authenticated using (client_id = auth.uid());
drop policy if exists "Admins manage projects" on public.projects;
create policy "Admins manage projects" on public.projects
  for all to authenticated using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));

drop policy if exists "Clients manage own project milestones" on public.project_milestones;
drop policy if exists "Clients read own project milestones" on public.project_milestones;
create policy "Clients read own project milestones" on public.project_milestones
  for select to authenticated
  using (exists (select 1 from public.projects p where p.id = project_id and p.client_id = auth.uid()));
drop policy if exists "Admins manage project milestones" on public.project_milestones;
create policy "Admins manage project milestones" on public.project_milestones
  for all to authenticated using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));

drop policy if exists "Clients manage own project files" on public.project_files;
drop policy if exists "Clients read own project files" on public.project_files;
create policy "Clients read own project files" on public.project_files
  for select to authenticated
  using (user_id = auth.uid() and exists (select 1 from public.projects p where p.id = project_id and p.client_id = auth.uid()));
drop policy if exists "Clients add own project files" on public.project_files;
create policy "Clients add own project files" on public.project_files
  for insert to authenticated
  with check (user_id = auth.uid() and exists (select 1 from public.projects p where p.id = project_id and p.client_id = auth.uid()));
drop policy if exists "Admins manage project files" on public.project_files;
create policy "Admins manage project files" on public.project_files
  for all to authenticated using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));

drop policy if exists "Clients read own project messages" on public.messages;
create policy "Clients read own project messages" on public.messages
  for select to authenticated
  using (exists (select 1 from public.projects p where p.id = project_id and p.client_id = auth.uid()));
drop policy if exists "Clients send own project messages" on public.messages;
create policy "Clients send own project messages" on public.messages
  for insert to authenticated
  with check (sender_id = auth.uid() and exists (select 1 from public.projects p where p.id = project_id and p.client_id = auth.uid()));
drop policy if exists "Clients update own project messages" on public.messages;
drop policy if exists "Clients delete own project messages" on public.messages;
drop policy if exists "Admins manage messages" on public.messages;
create policy "Admins manage messages" on public.messages
  for all to authenticated using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));

alter table public.project_request_rate_limits enable row level security;
revoke all on public.project_request_rate_limits from public, anon, authenticated, service_role;
grant select on public.project_request_rate_limits to service_role;
revoke all on function public.consume_project_request_rate_limit(text) from public, anon, authenticated;
grant execute on function public.consume_project_request_rate_limit(text) to service_role;

drop policy if exists "Users read own notifications" on public.notifications;
create policy "Users read own notifications" on public.notifications
  for select to authenticated using (user_id = auth.uid());
drop policy if exists "Users update own notifications" on public.notifications;
create policy "Users update own notifications" on public.notifications
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "Admins manage notifications" on public.notifications;
create policy "Admins manage notifications" on public.notifications
  for all to authenticated using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));

grant usage on schema public to anon, authenticated;
grant select on public.services, public.portfolio_items, public.packages, public.testimonials, public.blog_posts, public.site_settings to anon, authenticated;
revoke insert on public.project_requests, public.idea_submissions from anon, authenticated;
grant select, insert, update, delete on
  public.profiles, public.user_roles, public.services, public.portfolio_items,
  public.packages, public.project_requests, public.idea_submissions, public.projects,
  public.project_milestones, public.project_files, public.messages, public.testimonials,
  public.blog_posts, public.site_settings, public.notifications, public.project_request_notes
to authenticated;

insert into public.services (
  title_ar, title_en, description_ar, description_en, slug, is_published, sort_order,
  features_ar, features_en, technologies_ar, technologies_en, timeline_ar, timeline_en
) values
('مواقع إلكترونية', 'Websites', 'مواقع سريعة وواضحة تعرض قصتك وتحوّل الزوار إلى عملاء.', 'Fast, clear websites that tell your story and turn visitors into clients.', 'websites', true, 1, array['تصميم متجاوب مخصص','محتوى وصفحات قابلة للتعديل','أساسيات الظهور والأداء'], array['Custom responsive design','Editable content and pages','Search visibility and performance basics'], array['React','Next.js','Tailwind CSS'], array['React','Next.js','Tailwind CSS'], '٢–٣ أسابيع', '2–3 weeks'),
('تطبيقات ويب', 'Web Apps', 'منصات عملية تجمع البيانات والمهام والصلاحيات في تجربة واحدة.', 'Practical platforms that bring data, tasks and permissions into one experience.', 'web-apps', true, 2, array['تسجيل دخول وصلاحيات','لوحات بيانات مخصصة','بحث وفلاتر وتكاملات'], array['Authentication and roles','Custom dashboards','Search, filters and integrations'], array['React','TypeScript','Supabase'], array['React','TypeScript','Supabase'], '٤–٦ أسابيع', '4–6 weeks'),
('تطبيقات جوال', 'Mobile Apps', 'تجارب جوال سهلة الاستخدام مبنية لتعمل على المنصات الرئيسية.', 'Easy-to-use mobile experiences built for the major platforms.', 'mobile-apps', true, 3, array['تجربة متوافقة مع الجوال','إشعارات ومزامنة','دعم النشر'], array['Cross-platform experience','Notifications and sync','Release support'], array['React Native','Expo','TypeScript'], array['React Native','Expo','TypeScript'], '٤–٧ أسابيع', '4–7 weeks'),
('تصميم واجهات وتجربة المستخدم', 'UI/UX Design', 'واجهات مدروسة حول احتياجات المستخدم ونظام تصميم واضح.', 'Thoughtful interfaces shaped around user needs and a clear design system.', 'ui-ux', true, 4, array['رحلات المستخدم','نماذج أولية تفاعلية','نظام تصميم وتسليم للمطورين'], array['User journeys','Interactive prototypes','Design system and developer handoff'], array['Figma','Prototyping','Design systems'], array['Figma','Prototyping','Design systems'], '٢–٤ أسابيع', '2–4 weeks'),
('متاجر إلكترونية', 'E-commerce', 'متاجر تعرض المنتجات بوضوح وتسهّل تجربة الطلب والدفع.', 'Stores that present products clearly and simplify ordering and checkout.', 'ecommerce', true, 5, array['كتالوج منتجات وفلاتر','سلة ودفع آمن','إدارة الطلبات والمخزون'], array['Product catalogue and filters','Cart and secure checkout','Order and inventory management'], array['Next.js','Shopify','Payments'], array['Next.js','Shopify','Payments'], '٣–٥ أسابيع', '3–5 weeks'),
('صيانة ودعم', 'Maintenance & Support', 'متابعة مستمرة للمنتج مع تحديثات ومراقبة وتحسينات عملية.', 'Ongoing product care with updates, monitoring and practical improvements.', 'maintenance', true, 6, array['مراقبة الأداء والأخطاء','تحديثات ونسخ احتياطي','تحسينات دورية'], array['Performance and error monitoring','Updates and backups','Regular improvements'], array['Monitoring','CI/CD','Analytics'], array['Monitoring','CI/CD','Analytics'], 'شهريًا', 'Monthly')
on conflict (slug) do update set
  title_ar = excluded.title_ar, title_en = excluded.title_en,
  description_ar = excluded.description_ar, description_en = excluded.description_en,
  is_published = excluded.is_published, sort_order = excluded.sort_order,
  features_ar = excluded.features_ar, features_en = excluded.features_en,
  technologies_ar = excluded.technologies_ar, technologies_en = excluded.technologies_en,
  timeline_ar = excluded.timeline_ar, timeline_en = excluded.timeline_en;

delete from public.packages where slug in ('launch', 'growth', 'platform');

insert into public.portfolio_items (
  title_ar, title_en, description_ar, description_en, slug, is_published, sort_order, category_ar, category_en
) values
('مساحة أعمال إبداعية', 'Creative Portfolio', 'موقع بصري يعرض المشاريع والخدمات بوضوح ويشجع على التواصل.', 'A visual website that presents projects and services clearly and invites enquiries.', 'creative-portfolio', true, 1, 'موقع إلكتروني', 'Website'),
('منصة إدارة داخلية', 'Operations Platform', 'لوحة تحكم تجمع المهام والبيانات في مساحة عمل سهلة.', 'A dashboard bringing tasks and data together in a simple workspace.', 'operations-platform', true, 2, 'تطبيق ويب', 'Web app'),
('متجر منتجات مختارة', 'Curated Store', 'تجربة تسوق منظمة تساعد العملاء على اكتشاف المنتجات وإتمام الطلب.', 'An organized shopping experience that helps customers discover products and place orders.', 'curated-store', true, 3, 'تجارة إلكترونية', 'E-commerce'),
('تجربة حجز مبسطة', 'Simple Booking Experience', 'تدفق حجز مباشر يجعل اختيار الخدمة والموعد واضحًا.', 'A direct booking flow that makes choosing a service and time straightforward.', 'simple-booking', true, 4, 'تطبيق ويب', 'Web app')
on conflict (slug) do update set
  title_ar = excluded.title_ar, title_en = excluded.title_en,
  description_ar = excluded.description_ar, description_en = excluded.description_en,
  is_published = excluded.is_published, sort_order = excluded.sort_order,
  category_ar = excluded.category_ar, category_en = excluded.category_en;

insert into public.testimonials (
  title_ar, title_en, description_ar, description_en, slug, is_published, sort_order,
  client_name_ar, client_name_en, role_ar, role_en
) values
('تعاون واضح ونتيجة متقنة', 'Clear collaboration and a polished result', 'فهم الفريق احتياجاتنا وحوّلها إلى تجربة سهلة الاستخدام.', 'The team understood our needs and turned them into an easy-to-use experience.', 'clear-collaboration', true, 1, 'سارة', 'Sarah', 'صاحبة مشروع', 'Founder'),
('تجربة عمل منظمة', 'A well-organized process', 'كان التواصل مستمرًا والخطوات واضحة من البداية حتى الإطلاق.', 'Communication stayed consistent and each step was clear from kickoff through launch.', 'organized-process', true, 2, 'عمر', 'Omar', 'مدير منتج', 'Product Manager'),
('تفاصيل تصنع الفرق', 'Thoughtful details make a difference', 'التصميم والأداء يعكسان اهتمامًا حقيقيًا بالتفاصيل.', 'The design and performance show genuine care for the details.', 'thoughtful-details', true, 3, 'ليلى', 'Layla', 'مديرة إبداعية', 'Creative Director')
on conflict (slug) do update set
  title_ar = excluded.title_ar, title_en = excluded.title_en,
  description_ar = excluded.description_ar, description_en = excluded.description_en,
  is_published = excluded.is_published, sort_order = excluded.sort_order,
  client_name_ar = excluded.client_name_ar, client_name_en = excluded.client_name_en,
  role_ar = excluded.role_ar, role_en = excluded.role_en;

insert into public.blog_posts (
  title_ar, title_en, description_ar, description_en, slug, is_published, sort_order,
  excerpt_ar, excerpt_en, content_ar, content_en, published_at
) values
('كيف تبدأ مشروعك الرقمي بخطوات واضحة', 'How to start a digital project with clarity', 'دليل عملي لتحويل الفكرة إلى نطاق عمل قابل للتنفيذ.', 'A practical guide to turning an idea into an actionable scope.', 'start-a-digital-project', true, 1, 'ابدأ بتحديد المشكلة والجمهور والنتيجة التي تريد الوصول إليها.', 'Start by defining the problem, audience and outcome you want to achieve.', 'حدد المشكلة التي تريد حلها، ثم رتب احتياجات المستخدمين وحدد أول نسخة قابلة للإطلاق. يساعدك ذلك على اتخاذ قرارات واضحة حول النطاق والوقت.', 'Define the problem you want to solve, organize user needs and identify the first releasable version. This helps make clear decisions about scope and timing.', now()),
('اختيار الموقع أو التطبيق المناسب', 'Choosing between a website and an app', 'تعرف على الأسئلة التي تساعدك على اختيار شكل منتجك الرقمي.', 'Explore the questions that help choose the right shape for your digital product.', 'website-or-app', true, 2, 'الاختيار الأفضل يعتمد على سلوك المستخدم والمهام الأساسية.', 'The best choice depends on user behavior and the core tasks.', 'ابدأ من طريقة استخدام جمهورك للخدمة. المواقع مناسبة للوصول السريع والمحتوى، بينما التطبيقات تخدم الاستخدام المتكرر والتجارب المتخصصة.', 'Begin with how your audience uses the service. Websites work well for quick access and content, while apps can support frequent use and specialized experiences.', now()),
('أساسيات تجربة مستخدم أفضل', 'Foundations of a better user experience', 'مبادئ بسيطة تجعل المنتجات الرقمية أوضح وأسهل في الاستخدام.', 'Simple principles that make digital products clearer and easier to use.', 'better-user-experience', true, 3, 'الوضوح والاتساق وسهولة الوصول تصنع تجربة يومية أفضل.', 'Clarity, consistency and accessibility make everyday experiences better.', 'استخدم لغة مباشرة، واجعل الخطوات متوقعة، واختبر الواجهة مع أشخاص حقيقيين. التحسين المستمر يبدأ بملاحظة التفاصيل التي تعيق المستخدم.', 'Use direct language, make steps predictable and test the interface with real people. Continuous improvement begins by noticing details that slow users down.', now())
on conflict (slug) do update set
  title_ar = excluded.title_ar, title_en = excluded.title_en,
  description_ar = excluded.description_ar, description_en = excluded.description_en,
  is_published = excluded.is_published, sort_order = excluded.sort_order,
  excerpt_ar = excluded.excerpt_ar, excerpt_en = excluded.excerpt_en,
  content_ar = excluded.content_ar, content_en = excluded.content_en,
  published_at = excluded.published_at;

insert into public.site_settings (key, value) values
('brand', '{"name_ar":"أركوربت","name_en":"Arcorbit"}'::jsonb),
('contact', '{"email":"contact@arcorbit.dev","phone":""}'::jsonb),
('social_links', '{"instagram":{"url":"","enabled":false},"linkedin":{"url":"","enabled":false},"whatsapp":{"url":"","enabled":false},"telegram":{"url":"","enabled":false}}'::jsonb)
on conflict (key) do update set value = excluded.value;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('portfolio', 'portfolio', true, 10485760, array['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml']),
  ('project-files', 'project-files', false, 10485760, array['application/pdf', 'image/png', 'image/jpeg', 'image/webp', 'application/zip', 'application/x-zip-compressed']),
  ('avatars', 'avatars', true, 10485760, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Public portfolio and avatar reads" on storage.objects;
create policy "Public portfolio and avatar reads" on storage.objects
  for select to anon, authenticated
  using (bucket_id in ('portfolio', 'avatars'));
drop policy if exists "Users upload portfolio files to own folder" on storage.objects;
drop policy if exists "Users manage own avatars" on storage.objects;
create policy "Users manage own avatars" on storage.objects
  for all to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "Users manage own project files" on storage.objects;
create policy "Users manage own project files" on storage.objects
  for all to authenticated
  using (bucket_id = 'project-files' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'project-files' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "Admins manage storage objects" on storage.objects;
create policy "Admins manage storage objects" on storage.objects
  for all to authenticated
  using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'messages'
  ) then
    alter publication supabase_realtime add table public.messages;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'projects'
  ) then
    alter publication supabase_realtime add table public.projects;
  end if;
end
$$;

-- Project builder previews (matches migration 20261223010000_project_builder.sql)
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

-- Public interactive previews (matches migration 20261223020000_preview_runs.sql)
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

-- Admin upgrade (idempotent; mirrors supabase/admin-upgrade.sql)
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

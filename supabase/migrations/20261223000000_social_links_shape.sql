-- Migrate site_settings.social_links to:
--   {"instagram":{"url":"","enabled":false},"linkedin":{...},"whatsapp":{...},"telegram":{...}}
--
-- Idempotent: safe to run multiple times. Already-migrated entries keep their
-- url/enabled values, legacy string values become {url: <string>, enabled: true},
-- and legacy contact.whatsapp / contact.telegram are folded into social_links
-- when the matching social_links entry is missing.
-- Run manually in the Supabase SQL editor.

begin;

-- Replace the legacy placeholder contact email if it is still stored.
update public.site_settings
set value = jsonb_set(value, '{email}', to_jsonb('contact@arcorbit.dev'::text), true)
where key = 'contact'
  and value ->> 'email' = 'hello' || '@arcorbit.dev';

with contact as (
  select coalesce(
    (select value from public.site_settings where key = 'contact'),
    '{}'::jsonb
  ) as value
)
update public.site_settings as s
set value = jsonb_build_object(
  'instagram', case
    when jsonb_typeof(s.value -> 'instagram') = 'string'
      then jsonb_build_object('url', s.value ->> 'instagram', 'enabled', true)
    when jsonb_typeof(s.value -> 'instagram') = 'object'
      then jsonb_build_object(
        'url', case
          when jsonb_typeof(s.value -> 'instagram' -> 'url') = 'string'
            then s.value -> 'instagram' ->> 'url'
          else ''
        end,
        'enabled', coalesce((s.value -> 'instagram' -> 'enabled') = 'true'::jsonb, false)
      )
    else jsonb_build_object('url', '', 'enabled', false)
  end,
  'linkedin', case
    when jsonb_typeof(s.value -> 'linkedin') = 'string'
      then jsonb_build_object('url', s.value ->> 'linkedin', 'enabled', true)
    when jsonb_typeof(s.value -> 'linkedin') = 'object'
      then jsonb_build_object(
        'url', case
          when jsonb_typeof(s.value -> 'linkedin' -> 'url') = 'string'
            then s.value -> 'linkedin' ->> 'url'
          else ''
        end,
        'enabled', coalesce((s.value -> 'linkedin' -> 'enabled') = 'true'::jsonb, false)
      )
    else jsonb_build_object('url', '', 'enabled', false)
  end,
  'whatsapp', case
    when jsonb_typeof(s.value -> 'whatsapp') = 'string'
      then jsonb_build_object('url', s.value ->> 'whatsapp', 'enabled', true)
    when jsonb_typeof(s.value -> 'whatsapp') = 'object'
      then jsonb_build_object(
        'url', case
          when jsonb_typeof(s.value -> 'whatsapp' -> 'url') = 'string'
            then s.value -> 'whatsapp' ->> 'url'
          else ''
        end,
        'enabled', coalesce((s.value -> 'whatsapp' -> 'enabled') = 'true'::jsonb, false)
      )
    when jsonb_typeof(contact.value -> 'whatsapp') = 'string'
      and btrim(contact.value ->> 'whatsapp') <> ''
      then jsonb_build_object('url', contact.value ->> 'whatsapp', 'enabled', true)
    else jsonb_build_object('url', '', 'enabled', false)
  end,
  'telegram', case
    when jsonb_typeof(s.value -> 'telegram') = 'string'
      then jsonb_build_object('url', s.value ->> 'telegram', 'enabled', true)
    when jsonb_typeof(s.value -> 'telegram') = 'object'
      then jsonb_build_object(
        'url', case
          when jsonb_typeof(s.value -> 'telegram' -> 'url') = 'string'
            then s.value -> 'telegram' ->> 'url'
          else ''
        end,
        'enabled', coalesce((s.value -> 'telegram' -> 'enabled') = 'true'::jsonb, false)
      )
    when jsonb_typeof(contact.value -> 'telegram') = 'string'
      and btrim(contact.value ->> 'telegram') <> ''
      then jsonb_build_object('url', contact.value ->> 'telegram', 'enabled', true)
    else jsonb_build_object('url', '', 'enabled', false)
  end
)
from contact
where s.key = 'social_links';

insert into public.site_settings (key, value)
select
  'social_links',
  jsonb_build_object(
    'instagram', jsonb_build_object('url', '', 'enabled', false),
    'linkedin', jsonb_build_object('url', '', 'enabled', false),
    'whatsapp', case
      when jsonb_typeof(contact.value -> 'whatsapp') = 'string'
        and btrim(contact.value ->> 'whatsapp') <> ''
        then jsonb_build_object('url', contact.value ->> 'whatsapp', 'enabled', true)
      else jsonb_build_object('url', '', 'enabled', false)
    end,
    'telegram', case
      when jsonb_typeof(contact.value -> 'telegram') = 'string'
        and btrim(contact.value ->> 'telegram') <> ''
        then jsonb_build_object('url', contact.value ->> 'telegram', 'enabled', true)
      else jsonb_build_object('url', '', 'enabled', false)
    end
  )
from (
  select coalesce(
    (select value from public.site_settings where key = 'contact'),
    '{}'::jsonb
  ) as value
) as contact
where not exists (
  select 1 from public.site_settings where key = 'social_links'
);

commit;

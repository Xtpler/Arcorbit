alter table public.project_requests drop constraint if exists project_requests_timeline_valid;

alter table public.project_requests
  add column if not exists scope jsonb not null default '{}'::jsonb,
  add column if not exists tech_choice jsonb not null default '{}'::jsonb,
  add column if not exists details jsonb not null default '{}'::jsonb,
  add column if not exists quote varchar(1000);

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

alter table public.project_requests
  add column if not exists timeline jsonb not null default '{}'::jsonb;

alter table public.project_requests
  alter column scope set default '{}'::jsonb,
  alter column scope set not null,
  alter column tech_choice set default '{}'::jsonb,
  alter column tech_choice set not null,
  alter column timeline set default '{}'::jsonb,
  alter column timeline set not null,
  alter column details set default '{}'::jsonb,
  alter column details set not null;

alter table public.project_requests
  drop constraint if exists project_requests_budget_valid,
  drop constraint if exists project_requests_scope_object,
  drop constraint if exists project_requests_tech_choice_object,
  drop constraint if exists project_requests_timeline_object,
  drop constraint if exists project_requests_details_object,
  drop constraint if exists project_requests_details_description_length,
  drop constraint if exists project_requests_details_references_limit,
  drop constraint if exists project_requests_quote_length,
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
  add constraint project_requests_quote_length check (quote is null or char_length(quote) <= 1000);

delete from public.packages where slug in ('launch', 'growth', 'platform');

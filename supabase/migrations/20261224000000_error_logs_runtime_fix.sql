-- Restore runtime error reporting grants and make the rate-limit trigger independent of pgcrypto's schema.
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
grant insert on public.error_logs to anon, authenticated;
grant select, update on public.error_logs to authenticated;

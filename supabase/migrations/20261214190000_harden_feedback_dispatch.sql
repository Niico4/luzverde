begin;

-- A reservation consumes its permission to create. A later reservation only
-- reads Linear unless the last explicit HTTP response rejected creation (429).
alter table public.feedback_reports drop constraint feedback_sync_error_valid,
  add constraint feedback_sync_error_valid check (sync_error in
    ('LINEAR_SYNC_UNCONFIRMED', 'LINEAR_RATE_LIMITED', 'LINEAR_REJECTED'));

alter table public.feedback_dispatch_requests drop constraint feedback_dispatch_requests_outcome_check,
  add constraint feedback_dispatch_requests_outcome_check check (outcome in
    ('http_ok', 'http_error', 'network_error', 'response_missing', 'configuration_error'));

-- Retire the old claim contract so a stale worker cannot acquire new work.
drop function public.claim_feedback_reports(integer);

create function public.reserve_feedback_reports(
  p_limit integer default 3
)
returns table (
  report_id uuid,
  feedback_type text,
  feedback_description text,
  area text,
  created_at timestamptz,
  lease_token uuid,
  allow_create boolean
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_limit is null or p_limit not between 1 and 10 then
    raise exception 'INVALID_FEEDBACK_BATCH_SIZE';
  end if;

  return query
  with candidates as (
    select r.id, (r.sync_attempts = 0 or r.sync_error is not distinct from 'LINEAR_RATE_LIMITED') as allow_create
    from public.feedback_reports r
    where r.synced_at is null
      and r.sync_attempts < 8
      and r.next_sync_at <= clock_timestamp()
    order by r.next_sync_at, r.created_at, r.id
    limit p_limit
    for update skip locked
  )
  update public.feedback_reports r
  set
    sync_attempts = r.sync_attempts + 1,
    sync_lease = gen_random_uuid(),
    sync_error = null,
    next_sync_at = clock_timestamp() + interval '5 minutes'
  from candidates c
  where r.id = c.id
  returning
    r.id,
    r.type,
    r.description,
    r.area,
    r.created_at,
    r.sync_lease,
    c.allow_create;
end;
$$;

revoke all on function public.reserve_feedback_reports(integer)
  from public, anon, authenticated, service_role;

grant execute on function public.reserve_feedback_reports(integer)
  to service_role;

create or replace function public.finish_feedback_sync(
  p_report_id uuid,
  p_lease uuid,
  p_issue_id uuid default null,
  p_error text default null
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_report_id is null
    or p_lease is null
    or num_nonnulls(p_issue_id, p_error) <> 1
    or (
      p_issue_id is not null
      and p_issue_id <> p_report_id
    )
    or (
      p_error is not null
      and p_error not in ('LINEAR_SYNC_UNCONFIRMED', 'LINEAR_RATE_LIMITED', 'LINEAR_REJECTED')
    )
  then
    raise exception 'INVALID_FEEDBACK_SYNC_RESULT';
  end if;

  update public.feedback_reports r
  set
    linear_issue_id = p_issue_id,

    synced_at = case
      when p_issue_id is not null then clock_timestamp()
      else null
    end,

    sync_error = p_error,
    sync_attempts = case when p_error = 'LINEAR_REJECTED' then 8 else r.sync_attempts end,

    sync_lease = null,

    next_sync_at = case
      when p_issue_id is not null or p_error = 'LINEAR_REJECTED'
        then clock_timestamp()
      when p_error = 'LINEAR_RATE_LIMITED' then clock_timestamp() + interval '1 hour'
      else clock_timestamp() + make_interval(
        mins => least(
          5 * (1 << least(greatest(r.sync_attempts - 1, 0), 4)),
          60
        )
      )
    end
  where r.id = p_report_id
    and r.sync_lease = p_lease
    and r.synced_at is null
    and r.next_sync_at > clock_timestamp();

  return found;
end;
$$;

create or replace function public.pulse_feedback_reports()
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_app_url text;
  v_cron_secret text;

begin
  -- Observe previous HTTP requests.

  update public.feedback_dispatch_requests d
  set
    observed_at = clock_timestamp(),
    status_code = r.status_code,
    outcome = case
      when r.timed_out
        or r.error_msg is not null
        or r.status_code is null
        then 'network_error'

      when r.status_code between 200 and 299
        then 'http_ok'

      else 'http_error'
    end
  from net._http_response r
  where d.outcome is null
    and r.id = d.request_id;

  -- Detect requests whose response was never observed.

  update public.feedback_dispatch_requests
  set
    observed_at = clock_timestamp(),
    outcome = 'response_missing'
  where outcome is null
    and requested_at < now() - interval '15 minutes';

  -- Retain operational metadata for 30 days.

  delete from public.feedback_dispatch_requests
  where requested_at < now() - interval '30 days';

  -- Avoid unnecessary HTTP requests.

  if not exists (
    select 1
    from public.feedback_reports r
    where r.synced_at is null
      and r.sync_attempts < 8
      and r.next_sync_at <= clock_timestamp()
  ) then
    return;
  end if;

  -- Reuse existing application secrets.

  select decrypted_secret
  into v_app_url
  from vault.decrypted_secrets
  where name = 'luzverde_app_url';

  select decrypted_secret
  into v_cron_secret
  from vault.decrypted_secrets
  where name = 'luzverde_cron_secret';

  if v_app_url is null or v_app_url !~ '^https?://[a-zA-Z0-9.-]+(:[0-9]{1,5})?/?$'
    or v_cron_secret is null or v_cron_secret !~ '^[^[:space:][:cntrl:]]{16,}$'
  then
    insert into public.feedback_dispatch_requests(request_id, observed_at, outcome)
    values (0, clock_timestamp(), 'configuration_error')
    on conflict (request_id) do update set requested_at=excluded.requested_at,
      observed_at=excluded.observed_at;
    return;
  end if;

  -- Dispatch pending feedback reports.

  insert into public.feedback_dispatch_requests (
    request_id
  )
  values (
    net.http_post(
      url := rtrim(v_app_url, '/') || '/api/cron/feedback',

      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer ' || v_cron_secret
      ),

      body := '{}'::jsonb,

      timeout_milliseconds := 70000
    )
  );
end;
$$;

commit;

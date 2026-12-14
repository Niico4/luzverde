begin;

-- ============================================================
-- 1. Feedback synchronization integrity
-- ============================================================

alter table public.feedback_reports
  drop constraint feedback_sync_consistent,

  add constraint feedback_sync_consistent
    check (
      (synced_at is null and linear_issue_id is null)
      or (
        synced_at is not null
        and linear_issue_id is not null
        and linear_issue_id = id
      )
    );

-- ============================================================
-- 2. Dispatch observability
-- ============================================================

create table public.feedback_dispatch_requests (
  request_id bigint primary key,

  requested_at timestamptz not null default now(),

  observed_at timestamptz,

  status_code integer,

  outcome text check (
    outcome in (
      'http_ok',
      'http_error',
      'network_error',
      'response_missing'
    )
  )
);

alter table public.feedback_dispatch_requests
  enable row level security;

revoke all on public.feedback_dispatch_requests
  from public, anon, authenticated, service_role;

create index feedback_dispatch_requests_unobserved_idx
  on public.feedback_dispatch_requests (requested_at)
  where outcome is null;

-- ============================================================
-- 3. Feedback scheduler
-- ============================================================

create function public.pulse_feedback_reports()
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

  if nullif(btrim(v_app_url), '') is null
    or nullif(btrim(v_cron_secret), '') is null
  then
    raise exception 'FEEDBACK_SCHEDULER_NOT_CONFIGURED';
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

revoke all on function public.pulse_feedback_reports()
  from public, anon, authenticated, service_role;

-- ============================================================
-- 4. Register the scheduled job
-- ============================================================

select cron.schedule(
  'luzverde-feedback-dispatch',
  '*/2 * * * *',
  'select public.pulse_feedback_reports();'
);

-- Enable explicitly after configuring the target environment.

select cron.alter_job(
  jobid,
  active := false
)
from cron.job
where jobname = 'luzverde-feedback-dispatch';

commit;
begin;

-- ============================================================
-- 1. Feedback synchronization state
-- ============================================================

alter table public.feedback_reports
  add column linear_issue_id uuid unique,
  add column synced_at timestamptz,
  add column sync_attempts integer not null default 0,
  add column next_sync_at timestamptz not null default now(),
  add column sync_lease uuid,
  add column sync_error text,

  add constraint feedback_sync_attempts_valid
    check (sync_attempts >= 0),

  add constraint feedback_sync_consistent
    check (
      (synced_at is null and linear_issue_id is null)
      or
      (synced_at is not null and linear_issue_id = id)
    ),

  add constraint feedback_sync_error_valid
    check (
      sync_error is null
      or sync_error = 'LINEAR_SYNC_UNCONFIRMED'
    );

create index feedback_reports_pending_sync_idx
  on public.feedback_reports (next_sync_at, created_at)
  where synced_at is null and sync_attempts < 8;

-- ============================================================
-- 2. Claim pending feedback reports
-- ============================================================

create function public.claim_feedback_reports(
  p_limit integer default 3
)
returns table (
  report_id uuid,
  feedback_type text,
  area text,
  created_at timestamptz,
  lease_token uuid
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
    select r.id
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
    next_sync_at = clock_timestamp() + interval '5 minutes'
  from candidates c
  where r.id = c.id
  returning
    r.id,
    r.type,
    r.area,
    r.created_at,
    r.sync_lease;
end;
$$;

-- ============================================================
-- 3. Finish feedback synchronization
-- ============================================================

create function public.finish_feedback_sync(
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
      and p_error <> 'LINEAR_SYNC_UNCONFIRMED'
    )
  then
    raise exception 'INVALID_FEEDBACK_SYNC_RESULT';
  end if;

  update public.feedback_reports r
  set
    linear_issue_id = p_issue_id,

    synced_at = case
      when p_issue_id is not null
        then clock_timestamp()
      else null
    end,

    sync_error = p_error,

    sync_lease = null,

    next_sync_at = case
      when p_issue_id is not null
        then clock_timestamp()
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

-- ============================================================
-- 4. Function execution privileges
-- ============================================================

revoke all on function public.claim_feedback_reports(integer)
  from public, anon, authenticated, service_role;

grant execute on function public.claim_feedback_reports(integer)
  to service_role;

revoke all on function public.finish_feedback_sync(
  uuid, uuid, uuid, text
) from public, anon, authenticated, service_role;

grant execute on function public.finish_feedback_sync(
  uuid, uuid, uuid, text
) to service_role;

commit;
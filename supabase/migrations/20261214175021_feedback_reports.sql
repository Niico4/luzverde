begin;

-- ============================================================
-- 1. Feedback reports
-- ============================================================

create table public.feedback_reports (
  id uuid primary key default gen_random_uuid(),

  user_id uuid not null
    references public.users(id) on delete cascade,

  request_id uuid not null,

  type text not null
    check (type in ('bug', 'suggestion', 'other')),

  description text not null
    check (
      char_length(
        regexp_replace(
          description,
          '^[[:space:]]+|[[:space:]]+$',
          '',
          'g'
        )
      ) between 10 and 2000
    ),

  area text not null
    check (
      area in (
        'dashboard',
        'obligations',
        'credits',
        'accounts',
        'incomes',
        'notifications',
        'settings',
        'other'
      )
    ),

  status text not null default 'pending'
    check (status in ('pending', 'reviewed', 'resolved')),

  created_at timestamptz not null default now(),

  unique (user_id, request_id)
);

-- ============================================================
-- 2. Indexes
-- ============================================================

create index feedback_reports_user_created_idx
  on public.feedback_reports (user_id, created_at desc);

create index feedback_reports_status_created_idx
  on public.feedback_reports (status, created_at desc);

-- ============================================================
-- 3. Row-level security and permissions
-- ============================================================

alter table public.feedback_reports
  enable row level security;

revoke all on table public.feedback_reports
  from public, anon, authenticated, service_role;

grant select on public.feedback_reports
  to service_role;

grant update (status) on public.feedback_reports
  to service_role;

-- ============================================================
-- 4. Submit feedback
-- ============================================================

create function public.submit_feedback(
  p_request_id uuid,
  p_type text,
  p_description text,
  p_area text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := public.require_user_id();

  v_description text := regexp_replace(
    p_description,
    '^[[:space:]]+|[[:space:]]+$',
    '',
    'g'
  );

  v_existing public.feedback_reports%rowtype;
  v_report_id uuid;

begin
  -- Validate and normalize the submitted payload.

  if p_request_id is null
    or p_type is null
    or p_type not in ('bug', 'suggestion', 'other')
    or v_description is null
    or char_length(v_description) not between 10 and 2000
    or p_area is null
    or p_area not in (
      'dashboard',
      'obligations',
      'credits',
      'accounts',
      'incomes',
      'notifications',
      'settings',
      'other'
    )
  then
    raise exception 'INVALID_FEEDBACK';
  end if;

  -- Serialize feedback submissions from the same user.

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(
      'luzverde.feedback:' || v_user_id::text,
      0
    )
  );

  -- Return the original report when retrying the same request.

  select *
  into v_existing
  from public.feedback_reports
  where user_id = v_user_id
    and request_id = p_request_id;

  if found then
    if v_existing.type is distinct from p_type
      or v_existing.description is distinct from v_description
      or v_existing.area is distinct from p_area
    then
      raise exception 'FEEDBACK_REQUEST_CONFLICT';
    end if;

    return v_existing.id;
  end if;

  -- Limit new reports to five per rolling hour.
  -- Idempotent retries do not consume additional quota.

  if (
    select count(*)
    from public.feedback_reports
    where user_id = v_user_id
      and created_at >= clock_timestamp() - interval '1 hour'
  ) >= 5 then
    raise exception 'FEEDBACK_RATE_LIMIT_EXCEEDED';
  end if;

  -- Persist the report using the authenticated user identity.

  insert into public.feedback_reports (
    user_id,
    request_id,
    type,
    description,
    area,
    created_at
  )
  values (
    v_user_id,
    p_request_id,
    p_type,
    v_description,
    p_area,
    clock_timestamp()
  )
  returning id into v_report_id;

  return v_report_id;
end;
$$;

-- ============================================================
-- 5. Function execution privileges
-- ============================================================

revoke all on function public.submit_feedback(
  uuid, text, text, text
) from public, anon, authenticated, service_role;

grant execute on function public.submit_feedback(
  uuid, text, text, text
) to authenticated;

commit;
begin;

drop function public.claim_feedback_reports(integer);

create function public.claim_feedback_reports(
  p_limit integer default 3
)
returns table (
  report_id uuid,
  feedback_type text,
  feedback_description text,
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
    r.description,
    r.area,
    r.created_at,
    r.sync_lease;
end;
$$;

revoke all on function public.claim_feedback_reports(integer)
  from public, anon, authenticated, service_role;

grant execute on function public.claim_feedback_reports(integer)
  to service_role;

commit;
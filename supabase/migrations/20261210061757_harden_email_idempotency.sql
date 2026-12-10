-- Track the first delivery attempt.
alter table public.notification_deliveries
add column first_attempt_at timestamptz;


-- Existing unfinished email attempts have an unknown
-- idempotency window. Do not retry them automatically.
update public.notification_deliveries
set
  finished = true,
  lease = null,
  last_error = 'Ventana de idempotencia desconocida'
where channel = 'email'
  and attempts > 0
  and not finished;


-- Claim deliveries within the safe retry window.
create or replace function public.claim_notification_deliveries(
  p_channel text,
  p_limit integer default 10,
  p_delivery_kind text default null,
  p_user_id uuid default null
)
returns setof public.notification_deliveries
language sql
security definer
set search_path = ''
as $$
  with exhausted as (
    select d.id
    from public.notification_deliveries d
    where d.channel = p_channel
      and not d.finished
      and d.available_at <= now()
      and (
        p_delivery_kind is null
        or d.delivery_kind = p_delivery_kind
      )
      and (
        p_user_id is null
        or d.user_id = p_user_id
      )
      and (
        d.attempts >= 5
        or (
          d.channel = 'email'
          and d.first_attempt_at <= now() - interval '23 hours'
        )
      )
    for update skip locked
  ),
  closed as (
    update public.notification_deliveries d
    set
      finished = true,
      lease = null,
      last_error = case
        when d.channel = 'email'
          and d.first_attempt_at <= now() - interval '23 hours'
        then 'Ventana de idempotencia agotada'
        else 'Se agotaron los intentos de entrega'
      end
    from exhausted
    where d.id = exhausted.id
    returning d.id
  ),
  ready as (
    select d.id
    from public.notification_deliveries d
    where d.channel = p_channel
      and not d.finished
      and d.attempts < 5
      and d.available_at <= now()
      and (
        p_delivery_kind is null
        or d.delivery_kind = p_delivery_kind
      )
      and (
        p_user_id is null
        or d.user_id = p_user_id
      )
      and (
        d.channel <> 'email'
        or d.first_attempt_at is null
        or d.first_attempt_at > now() - interval '23 hours'
      )
    order by
      (d.delivery_kind = 'welcome_email') desc,
      d.available_at,
      d.id
    limit greatest(0, least(coalesce(p_limit, 10), 60))
    for update skip locked
  )
  update public.notification_deliveries d
  set
    attempts = attempts + 1,
    first_attempt_at = coalesce(d.first_attempt_at, now()),
    lease = gen_random_uuid(),
    available_at = now() + interval '10 minutes'
  from ready
  where d.id = ready.id
  returning d.*;
$$;
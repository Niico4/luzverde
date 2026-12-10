drop function public.claim_notification_deliveries(text, integer);

create function public.claim_notification_deliveries(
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
      and d.attempts >= 5
      and d.available_at <= now()
      and (
        p_delivery_kind is null
        or d.delivery_kind = p_delivery_kind
      )
      and (
        p_user_id is null
        or d.user_id = p_user_id
      )
    for update skip locked
  ),
  closed as (
    update public.notification_deliveries d
    set
      finished = true,
      lease = null,
      last_error = 'Se agotaron los intentos tras expirar la reserva'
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
    lease = gen_random_uuid(),
    available_at = now() + interval '10 minutes'
  from ready
  where d.id = ready.id
  returning d.*;
$$;

revoke all on function public.claim_notification_deliveries(
  text,
  integer,
  text,
  uuid
)
from public, anon, authenticated;

grant execute on function public.claim_notification_deliveries(
  text,
  integer,
  text,
  uuid
)
to service_role;
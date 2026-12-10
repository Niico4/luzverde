-- ============================================================
-- Notification delivery hardening
-- ============================================================

-- ============================================================
-- 1. Claim deliveries and enforce the retry limit
-- ============================================================

create or replace function public.claim_notification_deliveries(
  p_channel text,
  p_limit integer default 10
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
    for update skip locked
  ),
  closed as (
    update public.notification_deliveries d
    set finished = true,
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
    order by d.available_at, d.id
    limit greatest(0, least(coalesce(p_limit, 10), 60))
    for update skip locked
  )
  update public.notification_deliveries d
  set attempts = attempts + 1,
      lease = gen_random_uuid(),
      available_at = now() + interval '10 minutes'
  from ready
  where d.id = ready.id
  returning d.*;
$$;

-- ============================================================
-- 2. Validate the lease when finishing a delivery
-- ============================================================

create or replace function public.finish_notification_delivery(
  p_id uuid,
  p_lease uuid,
  p_accepted boolean,
  p_retry boolean,
  p_error text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  d public.notification_deliveries%rowtype;
begin
  if p_accepted is null
     or p_retry is null
     or (p_accepted and p_retry) then
    raise exception 'INVALID_NOTIFICATION_DELIVERY_RESULT';
  end if;

  update public.notification_deliveries
  set lease = null,
      finished = p_accepted or not p_retry or attempts >= 5,
      accepted_at = case
        when p_accepted then now()
        else null
      end,
      last_error = left(nullif(p_error, ''), 300),
      available_at = now() + make_interval(
        mins => 5 * (1 << least(attempts, 8))
      )
  where id = p_id
    and lease = p_lease
    and not finished
  returning * into d;

  if not found then
    raise exception 'NOTIFICATION_DELIVERY_LEASE_LOST';
  end if;

  if not p_accepted then
    return;
  end if;

  if d.channel = 'email' then
    update public.notifications
    set email_sent_at = coalesce(email_sent_at, now()),
        email_error = null
    where user_id = d.user_id
      and id = any(d.notification_ids);
  else
    update public.notifications
    set push_sent_at = coalesce(push_sent_at, now()),
        push_error = null
    where user_id = d.user_id
      and id = any(d.notification_ids);
  end if;
end;
$$;

-- ============================================================
-- 3. Restrict delivery RPC access
-- ============================================================

revoke all on function
  public.claim_notification_deliveries(text, integer)
from public, anon, authenticated;

revoke all on function
  public.finish_notification_delivery(
    uuid, uuid, boolean, boolean, text
  )
from public, anon, authenticated;

grant execute on function
  public.claim_notification_deliveries(text, integer)
to service_role;

grant execute on function
  public.finish_notification_delivery(
    uuid, uuid, boolean, boolean, text
  )
to service_role;

-- ============================================================
-- 4. Validate push subscription endpoints
-- ============================================================

alter table public.push_subscriptions
add constraint push_subscription_endpoint_valid
check (
  endpoint is not null
  and char_length(endpoint) between 1 and 4096
  and endpoint !~ '[[:space:][:cntrl:]#]'
  and position(chr(92) in endpoint) = 0
  and endpoint ~* (
    '^https://('
    || 'fcm[.]googleapis[.]com|'
    || 'updates[.]push[.]services[.]mozilla[.]com|'
    || '([a-z0-9-]+[.])+push[.]apple[.]com|'
    || '([a-z0-9-]+[.])+notify[.]windows[.]com'
    || ')(:443)?/'
  )
) not valid;

-- ============================================================
-- 5. Validate push subscription keys
-- ============================================================

alter table public.push_subscriptions
add constraint push_subscription_keys_valid
check (
  p256dh is not null
  and char_length(p256dh) = 87
  and p256dh ~ '^[A-Za-z0-9_-]+$'

  and auth is not null
  and char_length(auth) = 22
  and auth ~ '^[A-Za-z0-9_-]+$'

  and (
    user_agent is null
    or char_length(user_agent) <= 1024
  )
) not valid;

-- ============================================================
-- 6. Protect push subscription ownership
-- ============================================================

create or replace function public.register_push_subscription(
  p_endpoint text,
  p_p256dh text,
  p_auth text,
  p_user_agent text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := public.require_user_id();
  v_id uuid;
begin
  if p_endpoint is null
     or p_p256dh is null
     or p_auth is null then
    raise exception 'INVALID_PUSH_SUBSCRIPTION';
  end if;

  insert into public.push_subscriptions as s (
    user_id,
    endpoint,
    p256dh,
    auth,
    user_agent
  )
  values (
    v_user_id,
    p_endpoint,
    p_p256dh,
    p_auth,
    p_user_agent
  )
  on conflict (endpoint) do update
  set p256dh = excluded.p256dh,
      auth = excluded.auth,
      user_agent = excluded.user_agent
  where s.user_id = excluded.user_id
  returning s.id into v_id;

  if not found then
    raise exception 'PUSH_SUBSCRIPTION_CONFLICT';
  end if;

  return v_id;
end;
$$;

-- ============================================================
-- 7. Keep subscription mutations behind authenticated RPCs
-- ============================================================

revoke insert, update, delete, truncate
on public.push_subscriptions
from public, anon, authenticated;

revoke all on function
  public.register_push_subscription(text, text, text, text)
from public, anon, authenticated;

grant execute on function
  public.register_push_subscription(text, text, text, text)
to authenticated;
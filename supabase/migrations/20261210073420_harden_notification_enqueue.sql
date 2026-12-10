begin;

-- Notification enqueue idempotency

lock table public.notifications
  in share row exclusive mode;

lock table public.notification_deliveries
  in share row exclusive mode;

-- Prevent concurrent writes during the historical backfill.

lock table public.notifications in share row exclusive mode;
lock table public.notification_deliveries in share row exclusive mode;

-- ============================================================
-- 1. Create durable enqueue keys
-- ============================================================

create table public.notification_enqueue_keys (
  notification_id uuid not null
    references public.notifications(id) on delete cascade,

  channel text not null,

  target_key text not null,

  primary key (
    notification_id,
    channel,
    target_key
  ),

  constraint notification_enqueue_key_target_check
    check (
      (channel = 'email' and target_key = 'email')
      or (
        channel = 'push'
        and target_key <> ''
      )
    )
);

alter table public.notification_enqueue_keys
  enable row level security;

revoke all on table public.notification_enqueue_keys
  from public, anon, authenticated, service_role;

-- ============================================================
-- 2. Backfill keys from existing deliveries
-- ============================================================

insert into public.notification_enqueue_keys (
  notification_id,
  channel,
  target_key
)
select
  n.id,
  d.channel,
  case
    when d.channel = 'email' then 'email'
    else d.destination
  end
from public.notification_deliveries d
cross join lateral unnest(d.notification_ids) as item(notification_id)
join public.notifications n
  on n.id = item.notification_id
  and n.user_id = d.user_id
where d.delivery_kind = 'notification'
on conflict do nothing;

-- ============================================================
-- 3. Make notification enqueue idempotent
-- ============================================================

create or replace function public.enqueue_notification(
  n public.notifications
)
returns void
language sql
security definer
set search_path = ''
as $$
  with candidates as (
    select
      current_notification.id as notification_id,
      current_notification.user_id,
      current_notification.notification_type as event_type,

      (
        current_notification.created_at
        at time zone 'America/Bogota'
      )::date as business_day,

      target.channel,
      target.destination,
      target.target_key

    from public.notifications current_notification

    join public.notification_preferences p
      on p.user_id = current_notification.user_id

    cross join lateral (
      select
        'email'::text as channel,
        u.email::text as destination,
        'email'::text as target_key

      from auth.users u

      where u.id = current_notification.user_id
        and nullif(u.email, '') is not null
        and p.email_enabled
        and current_notification.email_sent_at is null
        and current_notification.email_error is null

      union all

      select
        'push'::text,
        s.id::text,
        s.id::text

      from public.push_subscriptions s

      where s.user_id = current_notification.user_id
        and p.push_enabled
        and current_notification.push_sent_at is null
        and current_notification.push_error is null
    ) target

    where current_notification.id = n.id
  ),

  claimed as (
    insert into public.notification_enqueue_keys (
      notification_id,
      channel,
      target_key
    )
    select
      c.notification_id,
      c.channel,
      c.target_key
    from candidates c

    on conflict (
      notification_id,
      channel,
      target_key
    )
    do nothing

    returning
      notification_id,
      channel,
      target_key
  )

  insert into public.notification_deliveries (
    user_id,
    channel,
    destination,
    event_type,
    business_day,
    notification_ids
  )
  select
    c.user_id,
    c.channel,
    c.destination,
    c.event_type,
    c.business_day,
    array[c.notification_id]

  from candidates c

  join claimed k
    on k.notification_id = c.notification_id
    and k.channel = c.channel
    and k.target_key = c.target_key

  on conflict (
    user_id,
    channel,
    destination,
    event_type,
    business_day
  )
  where attempts = 0 and not finished

  do update set
    notification_ids =
      notification_deliveries.notification_ids
      || excluded.notification_ids;
$$;

-- ============================================================
-- 4. Preserve internal-only access
-- ============================================================

revoke all on function public.enqueue_notification(
  public.notifications
)
from public, anon, authenticated;

commit;
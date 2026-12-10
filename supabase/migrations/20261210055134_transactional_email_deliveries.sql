-- ============================================================
-- 1. Support transactional email deliveries
-- ============================================================

alter table public.notification_deliveries
  add column delivery_kind text not null default 'notification',
  alter column event_type drop not null,
  alter column business_day drop not null;

alter table public.notification_deliveries
add constraint notification_delivery_kind_valid
check (
  (
    delivery_kind = 'notification'
    and event_type is not null
    and business_day is not null
  )
  or (
    delivery_kind = 'welcome_email'
    and channel = 'email'
    and event_type is null
    and business_day is null
    and cardinality(notification_ids) = 0
  )
);


-- ============================================================
-- 2. Prevent duplicate welcome emails
-- ============================================================

create unique index notification_welcome_email_unique
on public.notification_deliveries (user_id)
where delivery_kind = 'welcome_email';


-- ============================================================
-- 3. Enqueue welcome emails after account confirmation
-- ============================================================

create function public.enqueue_welcome_email()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.email_confirmed_at is null
     or nullif(new.email, '') is null then
    return new;
  end if;

  if tg_op = 'UPDATE' then
    if old.email_confirmed_at is not null then
      return new;
    end if;
  end if;

  insert into public.notification_deliveries (
    user_id,
    channel,
    destination,
    delivery_kind,
    notification_ids
  )
  values (
    new.id,
    'email',
    new.email,
    'welcome_email',
    array[]::uuid[]
  )
  on conflict (user_id)
    where delivery_kind = 'welcome_email'
  do nothing;

  return new;
end;
$$;

revoke all on function public.enqueue_welcome_email()
from public, anon, authenticated, service_role;


-- ============================================================
-- 4. Observe account confirmation
-- ============================================================

create constraint trigger enqueue_welcome_email
after insert or update on auth.users
deferrable initially deferred
for each row
execute function public.enqueue_welcome_email();


-- ============================================================
-- 5. Keep transactional deliveries out of notification history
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
  set
    lease = null,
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

  if not p_accepted
     or d.delivery_kind <> 'notification' then
    return;
  end if;

  if d.channel = 'email' then
    update public.notifications
    set
      email_sent_at = coalesce(email_sent_at, now()),
      email_error = null
    where user_id = d.user_id
      and id = any(d.notification_ids);
  else
    update public.notifications
    set
      push_sent_at = coalesce(push_sent_at, now()),
      push_error = null
    where user_id = d.user_id
      and id = any(d.notification_ids);
  end if;
end;
$$;
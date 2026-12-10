-- ============================================================
-- SMTP delivery hardening
-- ============================================================

-- ============================================================
-- 1. Track sending attempts and uncertain outcomes
-- ============================================================

alter table public.notification_deliveries
  add column sending_started_at timestamptz,
  add column uncertain_at timestamptz;

alter table public.notification_deliveries
  add constraint notification_delivery_sending_check
  check (
    sending_started_at is null
    or (
      channel = 'email'
      and lease is not null
      and not finished
      and accepted_at is null
      and uncertain_at is null
    )
  );

alter table public.notification_deliveries
  add constraint notification_delivery_uncertain_check
  check (
    uncertain_at is null
    or (
      channel = 'email'
      and finished
      and accepted_at is null
      and lease is null
      and sending_started_at is null
    )
  );

-- ============================================================
-- 2. Safely transition previously attempted email deliveries
-- ============================================================

-- Previously attempted deliveries may have been accepted by
-- the former transport without persisting the final outcome.
-- Do not automatically resend them through SMTP.

update public.notification_deliveries
set finished = true,
    lease = null,
    uncertain_at = now(),
    last_error = 'Resultado desconocido del transporte anterior'
where channel = 'email'
  and not finished
  and attempts > 0;

-- ============================================================
-- 3. Authorize the beginning of an SMTP delivery
-- ============================================================

create function public.begin_email_delivery(
  p_id uuid,
  p_lease uuid
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Lock the delivery before checking the lease expiration.

  perform 1
  from public.notification_deliveries d
  where d.id = p_id
    and d.channel = 'email'
    and d.lease = p_lease
    and not d.finished
  for update;

  if not found then
    return false;
  end if;

  update public.notification_deliveries d
  set sending_started_at = clock_timestamp()
  where d.id = p_id
    and d.channel = 'email'
    and d.lease = p_lease
    and d.available_at > clock_timestamp()
    and not d.finished
    and d.sending_started_at is null;

  return found;
end;
$$;

-- ============================================================
-- 4. Recover and claim available deliveries
-- ============================================================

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
  -- Close interrupted SMTP sends and exhausted deliveries.

  with terminal as (
    select
      d.id,
      (
        d.channel = 'email'
        and d.sending_started_at is not null
      ) as is_uncertain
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
          and d.sending_started_at is not null
        )
      )
    for update skip locked
  ),
  closed as (
    update public.notification_deliveries d
    set finished = true,
        lease = null,
        sending_started_at = null,
        uncertain_at = case
          when terminal.is_uncertain then now()
          else null
        end,
        last_error = case
          when terminal.is_uncertain
            then 'Resultado SMTP desconocido tras expirar la reserva'
          else 'Se agotaron los intentos tras expirar la reserva'
        end
    from terminal
    where d.id = terminal.id
    returning d.id
  ),

  -- Only claim deliveries that can be safely processed.

  ready as (
    select d.id
    from public.notification_deliveries d
    where d.channel = p_channel
      and not d.finished
      and d.attempts < 5
      and d.available_at <= now()
      and d.sending_started_at is null
      and d.uncertain_at is null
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
    limit greatest(
      0,
      least(coalesce(p_limit, 10), 60)
    )
    for update skip locked
  )

  update public.notification_deliveries d
  set attempts = d.attempts + 1,
      lease = gen_random_uuid(),
      available_at = now() + interval '10 minutes',
      first_attempt_at = coalesce(d.first_attempt_at, now())
  from ready
  where d.id = ready.id
  returning d.*;
$$;

-- ============================================================
-- 5. Finalize deliveries and schedule safe retries
-- ============================================================

-- Replace the previous signature to explicitly support
-- uncertain delivery outcomes.

drop function public.finish_notification_delivery(
  uuid,
  uuid,
  boolean,
  boolean,
  text
);

create function public.finish_notification_delivery(
  p_id uuid,
  p_lease uuid,
  p_accepted boolean,
  p_retry boolean,
  p_error text,
  p_uncertain boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  d public.notification_deliveries%rowtype;
begin
  -- Reject contradictory delivery outcomes.

  if p_accepted is null
     or p_retry is null
     or p_uncertain is null
     or (p_accepted and p_retry)
     or (p_uncertain and (p_accepted or p_retry)) then
    raise exception 'INVALID_NOTIFICATION_DELIVERY_RESULT';
  end if;

  update public.notification_deliveries nd
  set lease = null,
      sending_started_at = null,

      finished = (
        p_accepted
        or p_uncertain
        or not p_retry
        or nd.attempts >= 5
      ),

      accepted_at = case
        when p_accepted then now()
        else null
      end,

      uncertain_at = case
        when p_uncertain then now()
        else null
      end,

      last_error = case
        when p_accepted then null
        when p_uncertain then left(
          coalesce(
            nullif(p_error, ''),
            'Resultado del envío SMTP desconocido'
          ),
          300
        )
        else left(nullif(p_error, ''), 300)
      end,

      available_at = case
        when p_accepted
          or p_uncertain
          or not p_retry
          or nd.attempts >= 5
        then now()

        else now() + make_interval(
          mins => case
            when nd.delivery_kind = 'welcome_email'
              then 1 << greatest(nd.attempts - 1, 0)
            else 5 * (1 << least(nd.attempts, 8))
          end
        )
      end

  where nd.id = p_id
    and nd.lease = p_lease
    and not nd.finished

    -- Uncertain outcomes are only valid for authorized
    -- SMTP deliveries.

    and (
      not p_uncertain
      or (
        nd.channel = 'email'
        and nd.sending_started_at is not null
      )
    )

    -- Email acceptance requires prior send authorization.

    and (
      not p_accepted
      or nd.channel <> 'email'
      or nd.sending_started_at is not null
    )

  returning nd.* into d;

  if not found then
    raise exception 'NOTIFICATION_DELIVERY_LEASE_LOST';
  end if;

  -- Only confirmed acceptance updates notification timestamps.

  if not p_accepted then
    return;
  end if;

  -- Transactional emails do not belong to notifications.

  if d.delivery_kind <> 'notification' then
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
-- 6. Restrict delivery RPC access
-- ============================================================

revoke all on function
  public.begin_email_delivery(uuid, uuid)
from public, anon, authenticated;

revoke all on function
  public.claim_notification_deliveries(
    text,
    integer,
    text,
    uuid
  )
from public, anon, authenticated;

revoke all on function
  public.finish_notification_delivery(
    uuid,
    uuid,
    boolean,
    boolean,
    text,
    boolean
  )
from public, anon, authenticated;

grant execute on function
  public.begin_email_delivery(uuid, uuid)
to service_role;

grant execute on function
  public.claim_notification_deliveries(
    text,
    integer,
    text,
    uuid
  )
to service_role;

grant execute on function
  public.finish_notification_delivery(
    uuid,
    uuid,
    boolean,
    boolean,
    text,
    boolean
  )
to service_role;
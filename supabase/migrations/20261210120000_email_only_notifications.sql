begin;

-- Serialize the cutover with reminder creation and active queue workers.
lock table public.notifications, public.notification_deliveries,
  public.notification_enqueue_keys in access exclusive mode;

delete from public.notification_deliveries where channel = 'push';
delete from public.notification_enqueue_keys where channel = 'push';

alter table public.notification_enqueue_keys drop column channel, drop column target_key,
  add primary key (notification_id);
alter table public.notification_deliveries drop column channel;
create unique index notification_open_digest on public.notification_deliveries
  (user_id, destination, event_type, business_day) where attempts = 0 and not finished;
create index notification_delivery_ready on public.notification_deliveries (available_at) where not finished;

drop function public.register_push_subscription(text,text,text,text);
drop function public.remove_push_subscription(text);
drop table public.push_subscriptions;
drop function public.update_notification_preferences(boolean,boolean);
alter table public.notification_preferences drop column push_enabled;
alter table public.notifications drop column push_sent_at, drop column push_error;

create function public.update_notification_preferences(p_email_enabled boolean)
returns void language sql security definer set search_path = '' as $$
  insert into public.notification_preferences(user_id,email_enabled)
  values (public.require_user_id(), coalesce(p_email_enabled,true))
  on conflict(user_id) do update set email_enabled = excluded.email_enabled, updated_at = now();
$$;
revoke all on function public.update_notification_preferences(boolean) from public, anon;
grant execute on function public.update_notification_preferences(boolean) to authenticated;

create or replace function public.enqueue_notification(n public.notifications)
returns void language sql security definer set search_path = '' as $$
  with candidates as (
    select notice.id, notice.user_id, u.email as destination, notice.notification_type,
      (notice.created_at at time zone 'America/Bogota')::date as business_day
    from public.notifications notice
    join public.notification_preferences p on p.user_id = notice.user_id
    join auth.users u on u.id = notice.user_id
    where notice.id = n.id and p.email_enabled and nullif(u.email, '') is not null
      and notice.email_sent_at is null and notice.email_error is null
  ), claimed as (
    insert into public.notification_enqueue_keys(notification_id)
    select id from candidates on conflict do nothing returning notification_id
  )
  insert into public.notification_deliveries(user_id,destination,event_type,business_day,notification_ids)
  select c.user_id,c.destination,c.notification_type,c.business_day,array[c.id]
  from candidates c join claimed k on k.notification_id = c.id
  on conflict (user_id,destination,event_type,business_day) where attempts = 0 and not finished
  do update set notification_ids = notification_deliveries.notification_ids || excluded.notification_ids;
$$;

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
    and event_type is null
    and business_day is null
    and cardinality(notification_ids) = 0
  )
);


alter table public.notification_deliveries
  add constraint notification_delivery_sending_check
  check (
    sending_started_at is null
    or (
      lease is not null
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
      finished
      and accepted_at is null
      and lease is null
      and sending_started_at is null
    )
  );

create or replace function public.enqueue_welcome_email()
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
    destination,
    delivery_kind,
    notification_ids
  )
  values (
    new.id,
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

create or replace function public.begin_email_delivery(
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
    and d.lease = p_lease
    and not d.finished
  for update;

  if not found then
    return false;
  end if;

  update public.notification_deliveries d
  set sending_started_at = clock_timestamp()
  where d.id = p_id
    and d.lease = p_lease
    and d.available_at > clock_timestamp()
    and not d.finished
    and d.sending_started_at is null;

  return found;
end;
$$;

drop function public.claim_notification_deliveries(text,integer,text,uuid);
create or replace function public.claim_notification_deliveries(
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
        d.sending_started_at is not null
      ) as is_uncertain
    from public.notification_deliveries d
    where not d.finished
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
          d.sending_started_at is not null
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
    where not d.finished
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
revoke all on function public.claim_notification_deliveries(integer,text,uuid) from public,anon,authenticated;
grant execute on function public.claim_notification_deliveries(integer,text,uuid) to service_role;

create or replace function public.finish_notification_delivery(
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
      or nd.sending_started_at is not null
    )

    -- Email acceptance requires prior send authorization.

    and (
      not p_accepted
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

  update public.notifications
  set email_sent_at = coalesce(email_sent_at, now()),
      email_error = null
  where user_id = d.user_id
    and id = any(d.notification_ids);

end;
$$;

-- Change only the command; preserve the schedule, owner and paused state.
select cron.alter_job(
  job_id := jobid,
  command := $job$
    select net.http_post(
      url := rtrim(app.decrypted_secret, '/')
        || '/api/cron/deliveries',

      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer ' || secret.decrypted_secret
      ),

      body := '{}'::jsonb,

      timeout_milliseconds := 250000
    )
    from vault.decrypted_secrets as app
    cross join vault.decrypted_secrets as secret
    where app.name = 'luzverde_app_url'
      and secret.name = 'luzverde_cron_secret'
      and nullif(btrim(app.decrypted_secret), '') is not null
      and nullif(btrim(secret.decrypted_secret), '') is not null
      and exists (
        select 1
        from public.notification_deliveries as d
        where not d.finished
          and d.available_at <= now()
      );
  $job$
)
from cron.job
where jobname = 'luzverde-email-deliveries';

commit;

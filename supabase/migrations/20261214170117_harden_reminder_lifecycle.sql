begin;

-- Historical notices reserve their event in the baseline cycle. A genuine
-- change of due date starts a new cycle; migration itself cannot enqueue mail.
alter table public.simple_accounts add column due_revision bigint not null default 1;
alter table public.installments add column due_revision bigint not null default 1;
alter table public.notifications
  add column due_revision bigint not null default 1,
  drop constraint notifications_single_target,
  drop constraint notifications_installment_id_fkey,
  drop constraint notifications_simple_account_id_fkey,
  add constraint notifications_single_target check (num_nonnulls(installment_id, simple_account_id) <= 1),
  add constraint notifications_installment_id_fkey foreign key (installment_id)
    references public.installments(id) on delete set null,
  add constraint notifications_simple_account_id_fkey foreign key (simple_account_id)
    references public.simple_accounts(id) on delete set null;

drop index public.notifications_installment_event_unique;
drop index public.notifications_simple_account_event_unique;
create unique index notifications_installment_event_unique on public.notifications
  (installment_id, notification_type, due_revision) where installment_id is not null;
create unique index notifications_simple_account_event_unique on public.notifications
  (simple_account_id, notification_type, due_revision) where simple_account_id is not null;

create function public.advance_due_revision()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.due_revision := old.due_revision + case when new.due_date is distinct from old.due_date then 1 else 0 end;
  return new;
end;
$$;

-- Durable status only. Do not copy URLs, headers, response bodies or errors.
create table public.email_dispatch_requests (
  request_id bigint primary key,
  requested_at timestamptz not null default now(),
  observed_at timestamptz,
  status_code integer,
  outcome text check (outcome in ('http_ok','http_error','network_error','response_missing'))
);
alter table public.email_dispatch_requests enable row level security;
revoke all on public.email_dispatch_requests from public, anon, authenticated, service_role;
create index email_dispatch_requests_unobserved on public.email_dispatch_requests(requested_at)
  where outcome is null;

create function public.pulse_email_deliveries()
returns void language plpgsql set search_path = '' as $$
begin
  update public.email_dispatch_requests d
  set observed_at=now(), status_code=r.status_code,
    outcome=case when r.timed_out or r.error_msg is not null or r.status_code is null
      then 'network_error'
      when r.status_code between 200 and 299 then 'http_ok'
      else 'http_error' end
  from net._http_response r where d.outcome is null and r.id=d.request_id;

  update public.email_dispatch_requests set observed_at=now(), outcome='response_missing'
  where outcome is null and requested_at < now()-interval '15 minutes';
  delete from public.email_dispatch_requests where requested_at < now()-interval '30 days';

  insert into public.email_dispatch_requests(request_id)
  select net.http_post(
    url := rtrim(app.decrypted_secret, '/') || '/api/cron/deliveries',
    headers := jsonb_build_object('Content-Type','application/json',
      'Authorization','Bearer ' || secret.decrypted_secret),
    body := '{}'::jsonb,
    timeout_milliseconds := 250000
  )
  from vault.decrypted_secrets app cross join vault.decrypted_secrets secret
  where app.name='luzverde_app_url' and secret.name='luzverde_cron_secret'
    and nullif(btrim(app.decrypted_secret),'') is not null
    and nullif(btrim(secret.decrypted_secret),'') is not null
    and exists(select from public.notification_deliveries d where not d.finished and d.available_at <= now());
end;
$$;
revoke all on function public.pulse_email_deliveries() from public, anon, authenticated, service_role;

select cron.alter_job(jobid, command := 'select public.pulse_email_deliveries();')
from cron.job where jobname='luzverde-email-deliveries';
revoke all on function public.advance_due_revision() from public, anon, authenticated, service_role;
create trigger simple_accounts_due_revision before update of due_date on public.simple_accounts
  for each row execute function public.advance_due_revision();
create trigger installments_due_revision before update of due_date on public.installments
  for each row execute function public.advance_due_revision();

-- Days relative to the contractual deadline. Used at generation and at send.
create function public.reminder_event(p_days integer)
returns public.notification_type language sql immutable set search_path = '' as $$
  select (case
    when p_days between -2 and -1 then 'DUE_SOON'
    when p_days = 0 then 'DUE_TODAY'
    when p_days between 2 and 6 then 'OVERDUE_2_DAYS'
    when p_days >= 7 then 'OVERDUE_7_DAYS'
  end)::public.notification_type;
$$;
revoke all on function public.reminder_event(integer) from public, anon, authenticated, service_role;

create or replace function public.generate_due_notifications(p_today date, p_user_id uuid default null)
returns integer language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_count integer;
begin
  with targets as (
    select i.user_id, i.id as installment_id, null::uuid as simple_account_id,
      i.due_revision, public.reminder_event(p_today - i.due_date) as event,
      false as incoming,
      jsonb_build_object(
        'credit_id', c.id, 'credit_title', c.title, 'amount', i.total_amount,
        'due_date', i.due_date, 'installment_number', i.installment_number,
        'installment_count', c.installment_count, 'direction', 'OUTFLOW'
      ) as details
    from public.installments i
    join public.credits c on c.id=i.credit_id and c.user_id=i.user_id
    where c.state='active' and i.state in ('pending','overdue') and i.total_amount > 0
      and i.due_date <= p_today + 2
      and (p_today <= i.due_date or i.state='overdue')
      and (p_user_id is null or i.user_id=p_user_id)
    union all
    select a.user_id, null::uuid, a.id, a.due_revision,
      public.reminder_event(p_today - a.due_date), a.type='ACCOUNT_RECEIVABLE',
      jsonb_build_object(
        'account_title', a.title, 'amount', a.remaining_balance, 'due_date', a.due_date,
        'direction', case when a.type='ACCOUNT_RECEIVABLE' then 'INFLOW' else 'OUTFLOW' end
      )
    from public.simple_accounts a
    where a.state in ('pending','overdue','rescheduled') and a.remaining_balance > 0
      and a.due_date <= p_today + 2
      and (p_today <= a.due_date or a.state='overdue')
      and (p_user_id is null or a.user_id=p_user_id)
  )
  insert into public.notifications
    (user_id, installment_id, simple_account_id, due_revision, notification_type, title, message, details, created_at)
  select user_id, installment_id, simple_account_id, due_revision, event,
    (case when incoming then 'Cobro ' else 'Pago ' end) ||
      case event when 'DUE_SOON' then 'próximo a vencer' when 'DUE_TODAY' then 'para hoy'
        when 'OVERDUE_2_DAYS' then 'vencido' else 'vencido hace una semana' end,
    case when installment_id is not null then 'Una cuota de crédito requiere tu atención.'
      when incoming then 'Una cuenta por cobrar requiere tu atención.'
      else 'Una cuenta por pagar requiere tu atención.' end,
    details, clock_timestamp()
  from targets where event is not null
  on conflict do nothing;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- Old opt-ins keep their existing queue. Re-enabling never authorizes an
-- earlier notice, even if its delivery shares a digest with a new notice.
alter table public.notification_preferences
  add column email_enabled_since timestamptz not null default '-infinity';

create or replace function public.update_notification_preferences(p_email_enabled boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_user_id uuid := public.require_user_id();
begin
  if p_email_enabled is null then
    raise exception 'INVALID_NOTIFICATION_PREFERENCE';
  end if;
  insert into public.notification_preferences(user_id,email_enabled,email_enabled_since)
  values (v_user_id,p_email_enabled,clock_timestamp())
  on conflict(user_id) do update
    set email_enabled=excluded.email_enabled,
        email_enabled_since=case when excluded.email_enabled and not notification_preferences.email_enabled
          then clock_timestamp() else notification_preferences.email_enabled_since end,
        updated_at=now();
end;
$$;

alter table public.notification_deliveries
  add column authorized_notification_ids uuid[],
  add column skip_reason text;

-- A worker from before the cutover may already have started SMTP. Its only
-- possible payload was the original group. Preserve its acknowledgement.
update public.notification_deliveries set authorized_notification_ids=notification_ids
where sending_started_at is not null;

-- Old workers must fail closed; a JSON object must never be interpreted
-- as the boolean returned by the previous RPC.
drop function public.begin_email_delivery(uuid, uuid);
create function public.authorize_email_delivery(p_id uuid, p_lease uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  d public.notification_deliveries%rowtype;
  v_email text;
  v_confirmed_at timestamptz;
  v_enabled boolean;
  v_enabled_since timestamptz;
  v_reason text;
  v_today date;
  v_ids uuid[] := array[]::uuid[];
begin
  -- This first read takes no lock. Lock identity, then preferences, then
  -- the delivery; recheck the lease after any wait. Preference writes
  -- take only the preference lock. Financial rows are never locked here.
  select * into d from public.notification_deliveries
  where id=p_id and lease=p_lease and not finished;
  if not found then return jsonb_build_object('status','lease_lost'); end if;

  select email, email_confirmed_at into v_email, v_confirmed_at
  from auth.users where id=d.user_id for share;
  if d.delivery_kind='notification' then
    select email_enabled, email_enabled_since into v_enabled, v_enabled_since
    from public.notification_preferences where user_id=d.user_id for share;
  end if;

  select * into d from public.notification_deliveries
  where id=p_id and lease=p_lease and not finished and sending_started_at is null
  for update;
  if not found or d.available_at <= clock_timestamp() then
    return jsonb_build_object('status','lease_lost');
  end if;

  if d.delivery_kind='notification' and not coalesce(v_enabled,false) then
    v_reason := 'preferences_disabled';
  elsif v_confirmed_at is null then
    v_reason := 'email_unconfirmed';
  elsif v_email is distinct from d.destination then
    v_reason := 'recipient_changed';
  elsif d.delivery_kind='notification' then
    v_today := (clock_timestamp() at time zone 'America/Bogota')::date;
    select coalesce(array_agg(n.id order by n.id), array[]::uuid[]) into v_ids
    from public.notifications n
    left join public.installments i on i.id=n.installment_id and i.user_id=n.user_id
    left join public.credits c on c.id=i.credit_id and c.user_id=n.user_id
    left join public.simple_accounts a on a.id=n.simple_account_id and a.user_id=n.user_id
    where n.id=any(d.notification_ids) and n.user_id=d.user_id and n.notification_type=d.event_type
      and n.email_sent_at is null and n.created_at >= v_enabled_since
      and (
        (c.state='active' and i.state in ('pending','overdue') and i.total_amount > 0
          and (v_today <= i.due_date or i.state='overdue')
          and n.due_revision=i.due_revision and n.details->>'due_date'=i.due_date::text
          and public.reminder_event(v_today-i.due_date)=n.notification_type)
        or
        (a.state in ('pending','overdue','rescheduled') and a.remaining_balance > 0
          and (v_today <= a.due_date or a.state='overdue')
          and n.due_revision=a.due_revision and n.details->>'due_date'=a.due_date::text
          and public.reminder_event(v_today-a.due_date)=n.notification_type)
      );
    if cardinality(v_ids)=0 then v_reason := 'no_current_notifications'; end if;
  end if;

  if d.available_at <= clock_timestamp() then
    return jsonb_build_object('status','lease_lost');
  end if;
  if v_reason is not null then
    update public.notification_deliveries set finished=true, lease=null, skip_reason=v_reason,
      authorized_notification_ids=null, last_error=null, available_at=clock_timestamp()
    where id=d.id;
    return jsonb_build_object('status','skipped','reason',v_reason);
  end if;

  update public.notification_deliveries
  set sending_started_at=clock_timestamp(), authorized_notification_ids=v_ids
  where id=d.id;
  return jsonb_build_object('status','authorized','notificationIds',v_ids);
end;
$$;
revoke all on function public.authorize_email_delivery(uuid,uuid) from public, anon, authenticated, service_role;
grant execute on function public.authorize_email_delivery(uuid,uuid) to service_role;

create or replace function public.enqueue_notification(n public.notifications)
returns void language sql security definer set search_path = '' as $$
  with candidates as (
    select notice.id, notice.user_id, u.email as destination, notice.notification_type,
      (notice.created_at at time zone 'America/Bogota')::date as business_day
    from public.notifications notice
    join public.notification_preferences p on p.user_id = notice.user_id
    join auth.users u on u.id = notice.user_id
    where notice.id = n.id and p.email_enabled and u.email_confirmed_at is not null
      and notice.created_at >= p.email_enabled_since and nullif(u.email, '') is not null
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
      or (nd.sending_started_at is not null and nd.authorized_notification_ids is not null)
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
    and id = any(d.authorized_notification_ids);

end;
$$;

commit;

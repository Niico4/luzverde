-- ============================================================
-- 1. Optimize welcome email retry intervals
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
      mins => case
        when delivery_kind = 'welcome_email'
          then 1 << greatest(attempts - 1, 0)
        else 5 * (1 << least(attempts, 8))
      end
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


-- ============================================================
-- 2. Increase email delivery processing frequency
-- ============================================================

select cron.alter_job(
  job_id := jobid,
  schedule := '* * * * *'
)
from cron.job
where jobname = 'luzverde-email-deliveries';
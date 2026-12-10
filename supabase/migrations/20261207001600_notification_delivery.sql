-- A digest freezes on its first claim. Later events form a new digest instead
-- of changing the body of an already attempted provider request.
create table public.notification_deliveries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users on delete cascade,
  channel text not null check (channel in ('push','email')),
  destination text not null,
  event_type public.notification_type not null,
  business_day date not null,
  notification_ids uuid[] not null,
  attempts integer not null default 0,
  available_at timestamptz not null default now(),
  lease uuid,
  finished boolean not null default false,
  accepted_at timestamptz,
  last_error text
);
alter table public.notification_deliveries enable row level security;
revoke all on public.notification_deliveries from public, anon, authenticated, service_role;
create unique index notification_open_digest on public.notification_deliveries
(user_id, channel, destination, event_type, business_day) where attempts=0 and not finished;
create index notification_delivery_ready on public.notification_deliveries(channel,available_at) where not finished;

create function public.enqueue_notification(n public.notifications) returns void
language sql security definer set search_path=public,pg_temp as $$
 insert into public.notification_deliveries(user_id,channel,destination,event_type,business_day,notification_ids)
 select n.user_id,t.channel,t.destination,n.notification_type,(n.created_at at time zone 'America/Bogota')::date,array[n.id]
 from public.notification_preferences p cross join lateral (
   select 'email' as channel, u.email as destination from auth.users u where u.id=n.user_id and u.email is not null and p.email_enabled and n.email_sent_at is null and n.email_error is null
   union all select 'push', s.id::text from public.push_subscriptions s where s.user_id=n.user_id and p.push_enabled and n.push_sent_at is null and n.push_error is null
 ) t where p.user_id=n.user_id
 on conflict (user_id,channel,destination,event_type,business_day) where attempts=0 and not finished
 do update set notification_ids=notification_deliveries.notification_ids || excluded.notification_ids;
$$;
create function public.on_notification_enqueue() returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
begin perform public.enqueue_notification(new); return new; end $$;
revoke all on function public.enqueue_notification(public.notifications), public.on_notification_enqueue() from public,anon,authenticated,service_role;
create trigger enqueue_notification after insert on public.notifications for each row execute function public.on_notification_enqueue();
-- Old dispatch wrote timestamps for skips and failures. Preserve diagnostics,
-- but do not treat those timestamps as evidence of provider acceptance.
update public.notifications set email_sent_at=null where email_error is not null;
update public.notifications set push_sent_at=null where push_error is not null;
select public.enqueue_notification(n) from public.notifications n where email_sent_at is null or push_sent_at is null;

create function public.claim_notification_deliveries(p_channel text,p_limit integer default 10)
returns setof public.notification_deliveries language sql security definer set search_path=public,pg_temp as $$
 with ready as (select id from public.notification_deliveries where channel=p_channel and not finished and available_at<=now()
 order by available_at,id limit greatest(0,least(p_limit,60)) for update skip locked)
 update public.notification_deliveries d set attempts=attempts+1, lease=gen_random_uuid(), available_at=now()+interval '10 minutes'
 from ready where d.id=ready.id returning d.*;
$$;
create function public.finish_notification_delivery(p_id uuid,p_lease uuid,p_accepted boolean,p_retry boolean,p_error text)
returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare d public.notification_deliveries;
begin
 update public.notification_deliveries set lease=null, finished=p_accepted or not p_retry or attempts>=5,
 accepted_at=case when p_accepted then now() end, last_error=nullif(p_error,''),
 available_at=now()+make_interval(mins=>5*(1<<least(attempts,8)))
 where id=p_id and lease=p_lease and not finished returning * into d;
 if not found or not p_accepted then return; end if;
 if d.channel='email' then update public.notifications set email_sent_at=coalesce(email_sent_at,now()),email_error=null where user_id=d.user_id and id=any(d.notification_ids);
 else update public.notifications set push_sent_at=coalesce(push_sent_at,now()),push_error=null where user_id=d.user_id and id=any(d.notification_ids); end if;
end $$;
revoke all on function public.claim_notification_deliveries(text,integer),public.finish_notification_delivery(uuid,uuid,boolean,boolean,text) from public, anon, authenticated;
grant execute on function public.claim_notification_deliveries(text,integer),public.finish_notification_delivery(uuid,uuid,boolean,boolean,text) to service_role;

-- Page whole groups, not individual rows; RLS scopes the input to the caller.
create function public.notification_history(p_page integer) returns jsonb language sql stable security invoker set search_path=public,pg_temp as $$
 with grouped as (select (created_at at time zone 'America/Bogota')::date as day,notification_type,
 jsonb_agg(to_jsonb(n) || jsonb_build_object('amount_decimal',details->>'amount') order by created_at desc,id) as items
 from public.notifications n group by 1,2), page as (
 select * from grouped order by day desc,notification_type offset (greatest(p_page,1)::bigint-1)*10 limit 10)
 select jsonb_build_object('groups',coalesce((select jsonb_agg(to_jsonb(page) order by day desc,notification_type) from page),'[]'),
 'total',(select count(*) from grouped),'unread',(select count(*) from public.notifications where not is_read));
$$;
revoke all on function public.notification_history(integer) from public,anon;
grant execute on function public.notification_history(integer) to authenticated;

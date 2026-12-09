begin;
select no_plan();
select gen_random_uuid() as owner \gset
insert into auth.users(id,email,raw_user_meta_data) values(:'owner','queue-'||:'owner'||'@example.test','{}');
update public.notification_deliveries set available_at='infinity';
update public.notification_preferences set push_enabled=true,email_enabled=true where user_id=:'owner';
insert into public.push_subscriptions(user_id,endpoint,p256dh,auth) values(:'owner','https://example.test/'||:'owner','test','test');
select set_config('request.jwt.claim.sub',:'owner',true);
-- 61 distinct business days and two individual reminders on the last day.
insert into public.notifications(user_id,simple_account_id,notification_type,title,message,created_at)
select :'owner',public.create_simple_account('Fixture '||i,null,null,null,'ACCOUNT_PAYABLE',10,current_date+1),'DUE_TODAY','Test','Test',
 '2026-01-01 12:00+00'::timestamptz+least(i,61)*interval '1 day' from generate_series(1,62) i;
set local role authenticated;
select is((public.notification_history(2)->>'unread')::int,62,'global unread count on page two');
select is((public.notification_history(1)->>'total')::int,61,'daily event groups paginated intact');
select is(jsonb_array_length(public.notification_history(1)->'groups'->0->'items'),2,'all individual items in newest group');
select ok(not has_function_privilege(current_user,'public.claim_notification_deliveries(text,integer)','EXECUTE'),'dispatch is private');
reset role;
-- Email provider unavailable: worker only claims push. Its untouched email
-- backlog must not consume any slot in either push batch.
create temp table claimed as select * from public.claim_notification_deliveries('push',60);
select is((select count(*)::int from claimed),60,'first worker claims 60 push digests');
select is((select count(*)::int from public.claim_notification_deliveries('push',60)),1,'another worker reaches item 61 without touching email or active leases');
select is((select count(*)::int from public.notification_deliveries where user_id=:'owner' and channel='email' and attempts=0),61,'unconfigured channel remains untouched');
select id,lease,notification_ids[1] as notification from claimed limit 1 \gset
select public.finish_notification_delivery(:'id',gen_random_uuid(),true,false,'');
select ok((select push_sent_at is null from public.notifications where id=:'notification'),'wrong lease cannot acknowledge delivery');
select public.finish_notification_delivery(:'id',:'lease',false,true,'HTTP 503');
select ok((select not finished and available_at>now() from public.notification_deliveries where id=:'id'),'retry scheduled with backoff');
select ok((select push_sent_at is null from public.notifications where id=:'notification'),'failed provider request is not counted as sent');
update public.notification_deliveries set available_at=now() where id=:'id';
select lease as retry_lease from public.claim_notification_deliveries('push',1) \gset
select public.finish_notification_delivery(:'id',:'retry_lease',true,false,'');
select ok((select push_sent_at is not null and email_sent_at is null from public.notifications where id=:'notification'),'accepted retry only acknowledges its channel');
select * from finish();
rollback;

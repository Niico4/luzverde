begin;
select no_plan();
select gen_random_uuid() as owner \gset
insert into auth.users(id,email,raw_user_meta_data,email_confirmed_at)
values(:'owner','queue-'||:'owner'||'@example.test','{"legal":{"adult":true,"accepted":true,"authorized":true,"terms":"1","privacy":"1"}}',now());
update public.notification_deliveries set available_at='infinity';
update public.notification_preferences set email_enabled=true where user_id=:'owner';
insert into auth.sessions (id,user_id) values (gen_random_uuid(),:'owner') returning id as session_id \gset
select set_config('request.jwt.claims',json_build_object('sub',:'owner','session_id',:'session_id','role','authenticated')::text,true);
-- 61 distinct business days and two individual reminders on the last day.
insert into public.notifications(user_id,simple_account_id,notification_type,title,message,details,created_at)
select :'owner',public.create_simple_account('Fixture '||i,null,null,null,'ACCOUNT_PAYABLE',10,public.current_business_date()),'DUE_TODAY','Test','Test',
 jsonb_build_object('due_date',public.current_business_date()),
 '2026-01-01 12:00+00'::timestamptz+least(i,61)*interval '1 day' from generate_series(1,62) i;
set local role authenticated;
select is((public.notification_history(2)->>'unread')::int,62,'global unread count on page two');
select is((public.notification_history(1)->>'total')::int,61,'daily event groups paginated intact');
select is(jsonb_array_length(public.notification_history(1)->'groups'->0->'items'),2,'all individual items in newest group');
select ok(not has_function_privilege(current_user,'public.claim_notification_deliveries(integer,text,uuid)','EXECUTE'),'dispatch is private');
reset role;
select public.enqueue_notification(n) from public.notifications n where user_id=:'owner';
select is((select count(*)::int from public.notification_enqueue_keys k join public.notifications n on n.id=k.notification_id where n.user_id=:'owner'),62,'durable keys survive repeated enqueue');
select set_config('request.jwt.claims','{"role":"service_role"}',true);
set local role service_role;
create temp table claimed as select * from public.claim_notification_deliveries(60,'notification',:'owner');
select is((select count(*)::int from claimed),60,'worker claims sixty email digests');
select is((select count(*)::int from public.claim_notification_deliveries(60,'notification',:'owner')),1,'second worker skips leased rows');
select id,lease,notification_ids[1] as notification from claimed limit 1 \gset
select is(public.authorize_email_delivery(:'id',:'lease')->>'status','authorized','authorize SMTP before testing acknowledgement');
select throws_ok(format('select public.finish_notification_delivery(%L,%L,true,false,null,false)', :'id',gen_random_uuid()),'P0001','NOTIFICATION_DELIVERY_LEASE_LOST','wrong lease rejected');
reset role;
select ok((select email_sent_at is null from public.notifications where id=:'notification'),'wrong lease does not mark the notification as emailed');
set local role service_role;
select public.finish_notification_delivery(:'id',:'lease',false,true,'SMTP unavailable',false);
reset role;
select ok((select email_sent_at is null from public.notifications where id=:'notification'),'provider failure does not mark the notification as emailed');
select ok((select not finished and available_at>now() from public.notification_deliveries where id=:'id'),'retry scheduled with backoff');
update public.notification_deliveries set available_at=now() where id=:'id';
set local role service_role;
select lease as retry_lease from public.claim_notification_deliveries(1,'notification',:'owner') \gset
select is(public.authorize_email_delivery(:'id',:'retry_lease')->>'status','authorized','current lease authorizes SMTP');
select public.finish_notification_delivery(:'id',:'retry_lease',true,false,'',false);
reset role;
select ok((select email_sent_at is not null from public.notifications where id=:'notification'),'confirmed acceptance acknowledges reminder');
select * from finish();
rollback;

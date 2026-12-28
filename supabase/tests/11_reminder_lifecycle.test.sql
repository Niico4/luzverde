begin;
select no_plan();
select ok(to_regprocedure('public.begin_email_delivery(uuid,uuid)') is null,
  'legacy workers cannot authorize SMTP through the retired boolean RPC');
select gen_random_uuid() as owner, gen_random_uuid() as other,
  gen_random_uuid() as session_id, gen_random_uuid() as request_id,
  public.current_business_date() as today \gset
insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data) values
  (:'owner',:'owner'||'@reminder.test',now(),'{"legal":{"adult":true,"accepted":true,"authorized":true,"terms":"1","privacy":"1"}}'),
  (:'other',:'other'||'@reminder.test',now(),'{"legal":{"adult":true,"accepted":true,"authorized":true,"terms":"1","privacy":"1"}}');
set constraints all immediate;
insert into auth.sessions(id,user_id) values (:'session_id',:'owner');
select set_config('request.jwt.claims',json_build_object(
  'sub',:'owner','session_id',:'session_id','role','authenticated')::text,true);
set local role authenticated;
select ok((select email_enabled from public.notification_preferences where user_id=:'owner'),
  'new users opt in by default');
select throws_ok('select public.update_notification_preferences(null)',
  'P0001','INVALID_NOTIFICATION_PREFERENCE','null cannot grant consent');
select public.update_notification_preferences(false);
select public.create_simple_account('Pago',null,null,null,'ACCOUNT_PAYABLE',10,:'today') as payable \gset
select public.create_simple_account('Cobro',null,null,null,'ACCOUNT_RECEIVABLE',10,:'today') as receivable \gset
select public.create_credit('Cuota',null,null,null,10,0,'EA',1,:'today'::date-10,:'today') as credit \gset
reset role;
select is(public.generate_due_notifications(:'today'::date-3,:'owner'),0,'day -3 excluded');
select is(public.generate_due_notifications(:'today'::date-2,:'owner'),3,'day -2 supports all three targets');
select is(public.generate_due_notifications(:'today'::date-1,:'owner'),0,'day -1 does not duplicate DUE_SOON');
select is(public.generate_due_notifications(:'today',:'owner'),3,'exact day generates DUE_TODAY');
update public.simple_accounts set state='overdue' where user_id=:'owner';
update public.installments set state='overdue' where user_id=:'owner';
select is(public.generate_due_notifications(:'today'::date+1,:'owner'),0,'day +1 is outside both overdue windows');
select is(public.generate_due_notifications(:'today'::date+6,:'owner'),3,'day +6 catches up overdue notices');
select is(public.generate_due_notifications(:'today'::date+7,:'owner'),3,'day +7 generates its separate event');
select is(public.generate_due_notifications(:'today'::date+30,:'owner'),0,'long overdue does not repeat');
select is((select count(*)::int from public.notification_deliveries where user_id=:'owner'
  and delivery_kind='notification'),0,'opt-out does not suppress internal notices but blocks enqueue');
select lease as welcome_lease, id as welcome from public.claim_notification_deliveries(1,'welcome_email',:'owner') \gset
select is(public.authorize_email_delivery(:'welcome',:'welcome_lease')->>'status','authorized','welcome is independent of preferences');
select public.finish_notification_delivery(:'welcome',:'welcome_lease',true,false,null,false);

set local role authenticated;
select public.create_simple_account('Reprogramable',null,null,null,'ACCOUNT_PAYABLE',10,:'today'::date+1) as cycle \gset
reset role;
select public.generate_due_notifications(:'today',:'owner');
set local role authenticated;
select public.reschedule_simple_account(:'cycle',:'today'::date+2,null,'1',:'request_id') as rescheduling \gset
select is(public.reschedule_simple_account(:'cycle',:'today'::date+2,null,'1',:'request_id'),
  :'rescheduling'::uuid,'replaying reschedule does not create a cycle');
reset role;
select public.generate_due_notifications(:'today',:'owner');
set local role authenticated;
select public.reschedule_simple_account(:'cycle',:'today'::date+1,null,'2');
reset role;
select public.generate_due_notifications(:'today',:'owner');
select is((select array_agg(due_revision order by due_revision) from public.notifications
  where simple_account_id=:'cycle'),array[1,2,3]::bigint[],'returning to a prior deadline keeps all cycles');

-- Use a different owner for the delivery fixture, with no existing digests.
insert into auth.sessions(id,user_id) values (gen_random_uuid(),:'other') returning id as other_session \gset
select set_config('request.jwt.claims',json_build_object(
  'sub',:'other','session_id',:'other_session','role','authenticated')::text,true);
set local role authenticated;
select public.create_simple_account('Vigente',null,null,null,'ACCOUNT_RECEIVABLE',10,:'today') as current \gset
select public.create_simple_account('Pagada',null,null,null,'ACCOUNT_PAYABLE',10,:'today') as paid \gset
select public.create_simple_account('Eliminada',null,null,null,'ACCOUNT_PAYABLE',10,:'today') as removed \gset
select public.create_simple_account('Reprogramada',null,null,null,'ACCOUNT_PAYABLE',10,:'today') as changed \gset
select public.create_credit('Liquidado',null,null,null,10,0,'EA',1,:'today'::date-10,:'today') as settled \gset
reset role;
select is(public.generate_due_notifications(:'today',:'other'),5,'same-day group has five notices');
select id as current_notice from public.notifications where simple_account_id=:'current' \gset
select id as removed_notice from public.notifications where simple_account_id=:'removed' \gset
set local role authenticated;
select public.pay_simple_account(:'paid',10,gen_random_uuid());
select public.delete_simple_account(:'removed','1');
select public.reschedule_simple_account(:'changed',:'today'::date+10,null,'1');
select public.settle_credit(:'settled',gen_random_uuid(),9,'10','10');
reset role;
select ok((select simple_account_id is null from public.notifications where id=:'removed_notice'),
  'deleting the obligation preserves the internal notice without a target');
select id,lease from public.claim_notification_deliveries(1,'notification',:'other') \gset
select is(public.authorize_email_delivery(:'id',gen_random_uuid())->>'status','lease_lost','wrong lease cannot send');
select is(public.authorize_email_delivery(:'id',:'lease')->'notificationIds',
  jsonb_build_array(:'current_notice'::uuid),'only the still-open notice is authorized');
select is(public.authorize_email_delivery(:'id',:'lease')->>'status','lease_lost','authorization is exclusive');
select public.finish_notification_delivery(:'id',:'lease',true,false,null,false);
select is((select cardinality(notification_ids) from public.notification_deliveries where id=:'id'),5,
  'original digest remains available for audit');
select is((select authorized_notification_ids from public.notification_deliveries where id=:'id'),
  array[:'current_notice'::uuid],'delivery retains exactly the authorized members after acceptance');
select is((select array_agg(id) from public.notifications where user_id=:'other' and email_sent_at is not null),
  array[:'current_notice'::uuid],'SMTP acknowledgement marks only authorized notices');

set local role authenticated;
select public.create_simple_account('Vence mañana',null,null,null,'ACCOUNT_PAYABLE',10,:'today'::date+1) as expired \gset
reset role;
select public.generate_due_notifications(:'today'::date+1,:'other');
select id,lease from public.claim_notification_deliveries(1,'notification',:'other') \gset
select is(public.authorize_email_delivery(:'id',:'lease')->>'reason','no_current_notifications',
  'DUE_TODAY outside its window is closed without sending');
select ok((select finished and lease is null and last_error is null from public.notification_deliveries
  where id=:'id'),'intentional skips do not schedule retries or record SMTP failures');

-- Opting back in does not resurrect the old notice. A new notice on
-- the same day can still be appended to that unclaimed group.
set local role authenticated;
select public.create_simple_account('Antes',null,null,null,'ACCOUNT_PAYABLE',10,:'today') as before_opt_in \gset
reset role;
select public.generate_due_notifications(:'today',:'other');
set local role authenticated;
select public.update_notification_preferences(false);
select public.update_notification_preferences(true);
select public.create_simple_account('Después',null,null,null,'ACCOUNT_PAYABLE',10,:'today') as after_opt_in \gset
reset role;
select public.generate_due_notifications(:'today',:'other');
select d.id,d.lease from public.claim_notification_deliveries(60,'notification',:'other') d
where exists (
  select from public.notifications n
  where n.simple_account_id=:'before_opt_in' and n.id=any(d.notification_ids)
) \gset
select is(public.authorize_email_delivery(:'id',:'lease')->'notificationIds',
  (select jsonb_build_array(id) from public.notifications where simple_account_id=:'after_opt_in'),
  'only notices since the latest opt-in may be sent');
select public.finish_notification_delivery(:'id',:'lease',false,false,null,true);
select ok((select uncertain_at is not null and finished from public.notification_deliveries where id=:'id'),
  'uncertain SMTP results remain terminal');

-- Fixture construction for the three terminal guards, avoiding new financial writes.
insert into public.notification_deliveries(user_id,destination,event_type,business_day,notification_ids,lease,available_at,attempts)
values (:'other',:'other'||'@reminder.test','DUE_TODAY',:'today',array[:'current_notice'::uuid],gen_random_uuid(),now()+interval '1 minute',1)
returning id,lease \gset
delete from public.notification_preferences where user_id=:'other';
select is(public.authorize_email_delivery(:'id',:'lease')->>'reason','preferences_disabled','missing preferences fail closed');
insert into public.notification_preferences(user_id,email_enabled) values(:'other',true);
insert into public.notification_deliveries(user_id,destination,event_type,business_day,notification_ids,lease,available_at,attempts)
values (:'other','previous@reminder.test','DUE_TODAY',:'today',array[:'current_notice'::uuid],gen_random_uuid(),now()+interval '1 minute',1)
returning id,lease \gset
select is(public.authorize_email_delivery(:'id',:'lease')->>'reason','recipient_changed','changed recipient rejected at authorization');
update auth.users set email_confirmed_at=null where id=:'other';
insert into public.notification_deliveries(user_id,destination,event_type,business_day,notification_ids,lease,available_at,attempts)
values (:'other',:'other'||'@reminder.test','DUE_TODAY',:'today',array[:'current_notice'::uuid],gen_random_uuid(),now()+interval '1 minute',1)
returning id,lease \gset
select is(public.authorize_email_delivery(:'id',:'lease')->>'reason','email_unconfirmed','unconfirmed recipient rejected at authorization');

select is(public.reminder_event(('2028-02-29 04:59+00'::timestamptz at time zone 'America/Bogota')::date
  - date '2028-02-29')::text,'DUE_SOON','04:59 UTC is still the previous business day');
select is(public.reminder_event(('2028-02-29 05:00+00'::timestamptz at time zone 'America/Bogota')::date
  - date '2028-02-29')::text,'DUE_TODAY','05:00 UTC starts the new business day');

insert into public.notification_deliveries(user_id,destination,event_type,business_day,notification_ids,lease,available_at,attempts,sending_started_at)
values (:'other',:'other'||'@reminder.test','DUE_TODAY',:'today',array[:'current_notice'::uuid],
  gen_random_uuid(),now()-interval '1 minute',1,now()-interval '11 minutes')
returning id,lease \gset
select is(public.authorize_email_delivery(:'id',:'lease')->>'status','lease_lost','expired authorized delivery cannot restart SMTP');
select count(*) from public.claim_notification_deliveries(0,'notification',:'other');
select ok((select finished and uncertain_at is not null from public.notification_deliveries where id=:'id'),
  'interrupted SMTP becomes uncertain rather than a retry');
insert into public.notification_deliveries(user_id,destination,event_type,business_day,notification_ids,lease,available_at,attempts)
values (:'other',:'other'||'@reminder.test','DUE_TODAY',:'today',array[:'current_notice'::uuid],
  gen_random_uuid(),now()-interval '1 minute',5)
returning id,lease \gset
select is(public.authorize_email_delivery(:'id',:'lease')->>'status','lease_lost','expired unstarted lease cannot begin SMTP');
select count(*) from public.claim_notification_deliveries(0,'notification',:'other');
select ok((select finished and uncertain_at is null from public.notification_deliveries where id=:'id'),
  'exhausted unstarted delivery closes without inventing SMTP uncertainty');

insert into public.email_dispatch_requests(request_id,requested_at)
values (-990001,now()),(-990002,now()),(-990003,now()-interval '16 minutes');
insert into net._http_response(id,status_code,timed_out)
values (-990001,503,false),(-990002,null,true);
select public.pulse_email_deliveries();
select is((select outcome from public.email_dispatch_requests where request_id=-990001),
  'http_error','the scheduler records an actual endpoint failure, not just enqueue');
select is((select outcome from public.email_dispatch_requests where request_id=-990002),
  'network_error','the scheduler records a transport failure');
select is((select outcome from public.email_dispatch_requests where request_id=-990003),
  'response_missing','a lost response remains distinguishable from a confirmed failure');

select set_config('request.jwt.claims',json_build_object(
  'sub',:'owner','session_id',:'session_id','role','authenticated')::text,true);
set local role authenticated;
select public.create_credit('Crédito eliminado',null,null,null,10,0,'EA',1,:'today'::date-10,:'today')
  as deleted_credit \gset
reset role;
select public.generate_due_notifications(:'today',:'owner');
select id as deleted_credit_notice from public.notifications
where details->>'credit_id'=:'deleted_credit' \gset
set local role authenticated;
select public.delete_credit(:'deleted_credit','1');
reset role;
select ok((select installment_id is null and simple_account_id is null
    and details->>'credit_id'=:'deleted_credit'
  from public.notifications where id=:'deleted_credit_notice'),
  'deleted credit leaves historical details but no live installment link');

select * from finish();
rollback;

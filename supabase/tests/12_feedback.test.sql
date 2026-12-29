begin;
set local search_path = public, extensions;
select no_plan();
-- This pgTAP file rolls back in full. Defer only due reports that predate
-- the fixture, so a fixed-size global reservation batch selects its rows.
-- The original schedules are restored by rollback, including on failure.
update public.feedback_reports set next_sync_at=now()+interval '1 day'
where synced_at is null and sync_attempts < 8 and next_sync_at <= now();
select gen_random_uuid() as owner, gen_random_uuid() as sid, gen_random_uuid() as req \gset
insert into auth.users(id,email,raw_user_meta_data) values (:'owner', :'owner'||'@feedback.test','{"legal":{"adult":true,"accepted":true,"authorized":true,"terms":"1","privacy":"1"}}');
insert into auth.sessions(id,user_id) values (:'sid',:'owner');
select set_config('request.jwt.claims',json_build_object(
  'sub',:'owner','session_id',:'sid','role','authenticated')::text,true);

set local role authenticated;
select throws_ok('select * from public.feedback_reports','42501',
  'permission denied for table feedback_reports','application cannot read reports');
select throws_ok($$select public.submit_feedback(gen_random_uuid(),'bug','too short','settings')$$,
  'P0001','INVALID_FEEDBACK','SQL validates minimum length');
select throws_ok($$select public.submit_feedback(gen_random_uuid(),'bug','A useful report','/accounts/private')$$,
  'P0001','INVALID_FEEDBACK','SQL rejects raw routes');
select public.submit_feedback(:'req','bug','  A useful report  ','settings') as report \gset
select is(public.submit_feedback(:'req','bug','A useful report','settings'), :'report'::uuid,
  'retry returns the original after normalization');
select throws_ok(format('select public.submit_feedback(%L,''bug'',''Other useful report'',''settings'')', :'req'),
  'P0001','FEEDBACK_REQUEST_CONFLICT','different content cannot replay');
select public.submit_feedback(gen_random_uuid(),'other','Another report','dashboard') from generate_series(1,4);
select throws_ok($$select public.submit_feedback(gen_random_uuid(),'bug','A sixth report','settings')$$,
  'P0001','FEEDBACK_RATE_LIMIT_EXCEEDED','five new reports allowed');
reset role;

select ok(not active,'cron is disabled by default') from cron.job where jobname='luzverde-feedback-dispatch';
update public.feedback_reports set next_sync_at=now()+interval '1 day' where id<>:'report' and user_id=:'owner';
select lease_token, allow_create from public.reserve_feedback_reports(10)
  where report_id=:'report' \gset
select ok(:'allow_create'::boolean,'first reservation may create');
update public.feedback_reports set next_sync_at=now()-interval '1 second' where id=:'report';
select ok(not public.finish_feedback_sync(:'report',:'lease_token',:'report'),
  'expired lease cannot acknowledge');
select lease_token, allow_create from public.reserve_feedback_reports(10)
  where report_id=:'report' \gset
select ok(not :'allow_create'::boolean,'expired create reservation only permits reconciliation');
select ok(public.finish_feedback_sync(:'report',:'lease_token',:'report'),'lookup can confirm success');
select ok(not public.finish_feedback_sync(:'report',:'lease_token',null,'LINEAR_SYNC_UNCONFIRMED'),
  'stale worker cannot overwrite success');

select id as last_report from public.feedback_reports where user_id=:'owner' and id<>:'report' limit 1 \gset
update public.feedback_reports set sync_attempts=7, next_sync_at=now()-interval '1 second'
where id=:'last_report';
select lease_token from public.reserve_feedback_reports(10) where report_id=:'last_report' \gset
update public.feedback_reports set next_sync_at=now()-interval '1 second' where id=:'last_report';
select is((select count(*) from public.reserve_feedback_reports(10) where report_id=:'last_report'),
  0::bigint,'interrupted last attempt stays visible without another automatic claim');
select ok(exists(select from public.feedback_reports where id=:'last_report' and synced_at is null
  and sync_attempts=8 and next_sync_at<=now()),'operator can identify the exhausted lease');

select id as limited from public.feedback_reports where user_id=:'owner'
  and id not in (:'report',:'last_report') limit 1 \gset
update public.feedback_reports set next_sync_at=now()-interval '1 second' where id=:'limited';
select lease_token from public.reserve_feedback_reports(10) where report_id=:'limited' \gset
select ok(public.finish_feedback_sync(:'limited',:'lease_token',null,'LINEAR_RATE_LIMITED'),
  'explicit rate limit releases the lease');
select ok((select next_sync_at > now()+interval '59 minutes' from public.feedback_reports where id=:'limited'),
  'rate limit uses conservative backoff');
update public.feedback_reports set next_sync_at=now()-interval '1 second' where id=:'limited';
select lease_token,allow_create from public.reserve_feedback_reports(10) where report_id=:'limited' \gset
select ok(:'allow_create'::boolean,'a rejected mutation can be tried again');
update public.feedback_reports set next_sync_at=now()-interval '1 second' where id=:'limited';
select lease_token,allow_create from public.reserve_feedback_reports(10) where report_id=:'limited' \gset
select ok(not :'allow_create'::boolean,'the rate-limit permission was consumed by the previous reservation');
select ok(public.finish_feedback_sync(:'limited',:'lease_token',null,'LINEAR_SYNC_UNCONFIRMED'),
  'reconciliation failure cannot silently authorize creating again');

insert into public.feedback_dispatch_requests(request_id,requested_at)
values (-32001,now()),(-32002,now()),(-32003,now()-interval '16 minutes'),
  (-32004,now()-interval '31 days'),(-32005,now());
insert into net._http_response(id,status_code,timed_out)
values (-32001,503,false),(-32002,null,true),(-32005,200,false);
select public.pulse_feedback_reports();
select is((select outcome from public.feedback_dispatch_requests where request_id=-32001),'http_error');
select is((select outcome from public.feedback_dispatch_requests where request_id=-32002),'network_error');
select is((select outcome from public.feedback_dispatch_requests where request_id=-32003),'response_missing');
select is((select count(*) from public.feedback_dispatch_requests where request_id=-32004),0::bigint);
select is((select outcome from public.feedback_dispatch_requests where request_id=-32005),'http_ok');

delete from auth.users where id=:'owner';
select is((select count(*) from public.feedback_reports where user_id=:'owner'),0::bigint,
  'identity deletion cascades locally');
select * from finish();
rollback;

begin;
select no_plan();
select gen_random_uuid() as owner, gen_random_uuid() as sid,
  gen_random_uuid() as other, gen_random_uuid() as other_sid,
  gen_random_uuid() as request_id \gset
insert into auth.users(id,email,raw_user_meta_data) values
  (:'owner',:'owner'||'@reschedule-revision.test','{"legal":{"adult":true,"accepted":true,"authorized":true,"terms":"1","privacy":"1"}}'),
  (:'other',:'other'||'@reschedule-revision.test','{"legal":{"adult":true,"accepted":true,"authorized":true,"terms":"1","privacy":"1"}}');
insert into auth.sessions(id,user_id) values (:'sid',:'owner'),(:'other_sid',:'other');
set local role authenticated;
select set_config('request.jwt.claims',json_build_object(
  'sub',:'owner','session_id',:'sid','role','authenticated')::text,true);
select public.create_simple_account('Base',null,null,null,'ACCOUNT_PAYABLE',100,
  public.current_business_date()+10,0,null,gen_random_uuid()) as account \gset
select throws_ok(format('select public.reschedule_simple_account(%L,public.current_business_date()+20,null)',
  :'account'),'42883',null,'old 3-argument reschedule absent');
select throws_ok(format('select public.reschedule_simple_account(%L,public.current_business_date()+20,null,gen_random_uuid())',
  :'account'),'42883',null,'old UUID-only signature absent');
select throws_ok(format('select public.reschedule_simple_account(%L,public.current_business_date()+20,null,null::text)',
  :'account'),'P0001','INVALID_SIMPLE_ACCOUNT_DATA','missing revision rejected');
select throws_ok(format('select public.reschedule_simple_account(%L,public.current_business_date()+20,null,%L)',
  :'account','0'),'P0001','INVALID_SIMPLE_ACCOUNT_DATA','invalid revision rejected');
select throws_ok(format('select public.reschedule_simple_account(%L,public.current_business_date()+20,null,%L)',
  :'account','01'),'P0001','INVALID_SIMPLE_ACCOUNT_DATA','noncanonical revision rejected');
select throws_ok(format('select public.reschedule_simple_account(%L,public.current_business_date()+10,null,%L)',
  :'account','1'),'P0001','NEW_DUE_DATE_MUST_DIFFER','same date still rejected');
select is((select count(*) from public.rescheduling_records where simple_account_id=:'account'),
  0::bigint,'same-date request writes no history');
select is((select count(*) from public.financial_events where entity_id=:'account'
  and event_type='SIMPLE_ACCOUNT_RESCHEDULED'),0::bigint,'same-date request writes no event');

select public.reschedule_simple_account(:'account',public.current_business_date()+20,
  'First','1',:'request_id') as first_record \gset
select is(public.reschedule_simple_account(:'account',public.current_business_date()+20,
  'First','1',:'request_id'),:'first_record'::uuid,
  'exact retry returns same receipt even though revision has advanced');
select throws_ok(format(
  'select public.reschedule_simple_account(%L,public.current_business_date()+30,%L,%L,%L)',
  :'account','First','1',:'request_id'),
  'P0001','IDEMPOTENCY_KEY_REUSED','changed parameters cannot reuse receipt');
select is((select edit_revision from public.simple_accounts where id=:'account'),
  2::bigint,'reschedule advances shared edit revision once');
select throws_ok(format('select public.reschedule_simple_account(%L,public.current_business_date()+30,null,%L)',
  :'account','1'),'P0001','SIMPLE_ACCOUNT_RESCHEDULE_CONFLICT',
  'second reprogramming from the same old screen conflicts');
select is((select count(*) from public.rescheduling_records where simple_account_id=:'account'),
  1::bigint,'conflict and replay add no history');
select is((select count(*) from public.financial_events where entity_id=:'account'
  and event_type='SIMPLE_ACCOUNT_RESCHEDULED'),1::bigint,
  'conflict and replay add no event');
select throws_ok(format($$select public.update_simple_account(%L,'Stale',null,null,null,
  'ACCOUNT_PAYABLE',100,public.current_business_date()+10,'1')$$,:'account'),
  'P0001','SIMPLE_ACCOUNT_EDIT_CONFLICT','rescheduling first invalidates editing');
select throws_ok(format('select public.delete_simple_account(%L,%L)',:'account','1'),
  'P0001','SIMPLE_ACCOUNT_DELETE_CONFLICT','rescheduling first invalidates deletion');

select public.reschedule_simple_account(:'account',public.current_business_date()+10,
  'Back','2',gen_random_uuid());
select is((select edit_revision from public.simple_accounts where id=:'account'),
  3::bigint,'ABA changes revision even when date is restored');
select throws_ok(format('select public.reschedule_simple_account(%L,public.current_business_date()+30,null,%L)',
  :'account','1'),'P0001','SIMPLE_ACCOUNT_RESCHEDULE_CONFLICT',
  'ABA cannot validate an old reschedule');
select public.update_simple_account(:'account','Edited',null,null,null,'ACCOUNT_PAYABLE',
  100,public.current_business_date()+10,'3');
select throws_ok(format('select public.reschedule_simple_account(%L,public.current_business_date()+30,null,%L)',
  :'account','3'),'P0001','SIMPLE_ACCOUNT_RESCHEDULE_CONFLICT',
  'editing first invalidates an old reschedule');
select is((select due_date from public.simple_accounts where id=:'account'),
  public.current_business_date()+10,'stale reschedule preserves date');

select public.create_simple_account('Delete first',null,null,null,'ACCOUNT_PAYABLE',10,
  public.current_business_date()+10,0,null,gen_random_uuid()) as removed \gset
select public.delete_simple_account(:'removed','1');
select throws_ok(format('select public.reschedule_simple_account(%L,public.current_business_date()+20,null,%L)',
  :'removed','1'),'P0001','SIMPLE_ACCOUNT_NOT_FOUND',
  'deleting first makes later reschedule impossible');
select public.create_simple_account('Reschedule first',null,null,null,'ACCOUNT_PAYABLE',10,
  public.current_business_date()+10,0,null,gen_random_uuid()) as rescheduled \gset
select public.reschedule_simple_account(:'rescheduled',public.current_business_date()+20,
  'Moved','1');
select throws_ok(format('select public.delete_simple_account(%L,%L)',:'rescheduled','1'),
  'P0001','SIMPLE_ACCOUNT_DELETE_CONFLICT','rescheduling first invalidates stale delete');
select public.delete_simple_account(:'rescheduled','2');
select is((select count(*) from public.simple_accounts where id=:'rescheduled'),0::bigint,
  'current-version delete after reschedule succeeds');

-- Partial payments preserve the ability to reschedule; full payment does not.
select public.pay_simple_account(:'account',10,gen_random_uuid());
select is((select edit_revision from public.simple_accounts where id=:'account'),4::bigint,
  'partial payment does not increment shared revision');
select public.reschedule_simple_account(:'account',public.current_business_date()+30,
  'After payment','4');
select ok((select remaining_balance=90 and edit_revision=5 and due_date=public.current_business_date()+30
  from public.simple_accounts where id=:'account'),
  'current-version reschedule preserves partial balance');
select public.pay_simple_account(:'account',90,gen_random_uuid());
select throws_ok(format('select public.reschedule_simple_account(%L,public.current_business_date()+40,null,%L)',
  :'account','5'),'P0001','SIMPLE_ACCOUNT_ALREADY_PAID',
  'paid account still cannot be reprogrammed');

select set_config('request.jwt.claims',json_build_object(
  'sub',:'other','session_id',:'other_sid','role','authenticated')::text,true);
select throws_ok(format('select public.reschedule_simple_account(%L,public.current_business_date()+40,null,%L)',
  :'account','5'),'P0001','SIMPLE_ACCOUNT_NOT_FOUND',
  'another owner cannot inspect or reprogram the account');
select set_config('request.jwt.claims',json_build_object(
  'sub',:'owner','session_id',:'sid','role','authenticated')::text,true);
select is((select count(*) from public.financial_events where entity_id=:'account'
  and event_type='SIMPLE_ACCOUNT_RESCHEDULED'),3::bigint,
  'only three effective reschedules emitted events');
select is((select count(*) from public.rescheduling_records
  where simple_account_id=:'account'),3::bigint,
  'only three effective reschedules created records');
select * from finish();
rollback;

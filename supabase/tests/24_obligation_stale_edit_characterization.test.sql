begin;
select no_plan();
select gen_random_uuid() as owner, gen_random_uuid() as sid,
  gen_random_uuid() as other, gen_random_uuid() as other_sid \gset
insert into auth.users(id,email,raw_user_meta_data) values
  (:'owner',:'owner'||'@h1.test','{"legal":{"adult":true,"accepted":true,"authorized":true,"terms":"1","privacy":"1"}}'),
  (:'other',:'other'||'@h1.test','{"legal":{"adult":true,"accepted":true,"authorized":true,"terms":"1","privacy":"1"}}');
insert into auth.sessions(id,user_id) values (:'sid',:'owner'),(:'other_sid',:'other');
set local role authenticated;
select set_config('request.jwt.claims',json_build_object(
  'sub',:'owner','session_id',:'sid','role','authenticated')::text,true);

select public.create_credit('Base',null,null,null,100,0,'PERIODIC',2,
  public.current_business_date()-1,public.current_business_date()+1) as credit \gset
select public.create_simple_account('Base',null,null,null,'ACCOUNT_PAYABLE',100,
  public.current_business_date()+10,0,null,gen_random_uuid()) as account \gset
select is((select edit_revision from public.credits_decimal where id=:'credit'),'1',
  'existing credit view exposes decimal text revision');
select is((select edit_revision from public.simple_accounts_decimal where id=:'account'),'1',
  'existing account view exposes decimal text revision');

select throws_ok(format($$select public.update_credit(%L,'Base',null,null,null,
  100,0,'PERIODIC',2,public.current_business_date()-1,
  public.current_business_date()+1)$$,:'credit'),'42883',null,'old credit update signature absent');
select throws_ok(format('select public.delete_credit(%L)',:'credit'),
  '42883',null,'old credit delete signature absent');
select throws_ok(format($$select public.update_simple_account(%L,'Base',null,null,null,
  'ACCOUNT_PAYABLE',100,public.current_business_date()+10)$$,:'account'),
  '42883',null,'old account update signature absent');
select throws_ok(format('select public.delete_simple_account(%L)',:'account'),
  '42883',null,'old account delete signature absent');

select throws_ok(format($$select public.update_credit(%L,'Base',null,null,null,
  100,0,'PERIODIC',2,public.current_business_date()-1,
  public.current_business_date()+1,'CALCULATED',null,null::text)$$,:'credit'),
  'P0001','INVALID_CREDIT_DATA','credit edit rejects missing revision');
select throws_ok(format('select public.delete_credit(%L,%L)',:'credit','01'),
  'P0001','INVALID_CREDIT_DATA','credit delete requires canonical revision text');
select throws_ok(format('select public.delete_credit(%L,null::text)',:'credit'),
  'P0001','INVALID_CREDIT_DATA','credit delete rejects missing revision');
select throws_ok(format($$select public.update_credit(%L,'Base',null,null,null,
  100,0,'PERIODIC',2,public.current_business_date()-1,
  public.current_business_date()+1,'CALCULATED',null,'0')$$,:'credit'),
  'P0001','INVALID_CREDIT_DATA','credit edit rejects invalid revision');
select throws_ok(format('select public.delete_credit(%L,%L)',:'credit','bad'),
  'P0001','INVALID_CREDIT_DATA','credit delete rejects invalid revision');
select throws_ok(format($$select public.update_simple_account(%L,'Base',null,null,null,
  'ACCOUNT_PAYABLE',100,public.current_business_date()+10,null::text)$$,:'account'),
  'P0001','INVALID_SIMPLE_ACCOUNT_DATA','account edit rejects missing revision');
select throws_ok(format('select public.delete_simple_account(%L,%L)',:'account','x'),
  'P0001','INVALID_SIMPLE_ACCOUNT_DATA','account delete rejects invalid revision');
select throws_ok(format('select public.delete_simple_account(%L,null::text)',:'account'),
  'P0001','INVALID_SIMPLE_ACCOUNT_DATA','account delete rejects missing revision');
select throws_ok(format($$select public.update_simple_account(%L,'Base',null,null,null,
  'ACCOUNT_PAYABLE',100,public.current_business_date()+10,'0')$$,:'account'),
  'P0001','INVALID_SIMPLE_ACCOUNT_DATA','account edit rejects invalid revision');

-- A no-op includes whitespace normalization and must not write the locked row.
select id as installment from public.installments where credit_id=:'credit'
  and installment_number=1 \gset
select updated_at::text as credit_updated from public.credits where id=:'credit' \gset
select updated_at::text as account_updated from public.simple_accounts where id=:'account' \gset
select public.update_credit(:'credit',' Base ',null,' ',null,100,0,'PERIODIC',2,
  public.current_business_date()-1,public.current_business_date()+1,'CALCULATED',null,'1');
select public.update_simple_account(:'account',' Base ',' ',null,null,'ACCOUNT_PAYABLE',
  100,public.current_business_date()+10,'1');
select ok((select edit_revision=1 and updated_at::text=:'credit_updated'
  from public.credits where id=:'credit'), 'credit no-op keeps revision and timestamp');
select ok((select edit_revision=1 and updated_at::text=:'account_updated'
  from public.simple_accounts where id=:'account'), 'account no-op keeps revision and timestamp');
select is((select id from public.installments where credit_id=:'credit'
  and installment_number=1),:'installment'::uuid,'credit no-op keeps schedule identity');
select is((select count(*) from public.financial_events where entity_id in (:'credit',:'account')
  and event_type in ('CREDIT_UPDATED','SIMPLE_ACCOUNT_UPDATED')),0::bigint,
  'no-op writes no update event');

select public.update_credit(:'credit','A',null,null,null,100,0,'PERIODIC',2,
  public.current_business_date()-1,public.current_business_date()+1,'CALCULATED',null,'1');
select public.update_simple_account(:'account','A',null,null,null,'ACCOUNT_PAYABLE',
  100,public.current_business_date()+10,'1');
select throws_ok(format($$select public.update_credit(%L,'B',null,null,null,
  100,0,'PERIODIC',2,public.current_business_date()-1,
  public.current_business_date()+1,'CALCULATED',null,'1')$$,:'credit'),
  'P0001','CREDIT_EDIT_CONFLICT','credit stale same-field edit rejected');
select throws_ok(format($$select public.update_credit(%L,'Base',null,'Other field',null,
  100,0,'PERIODIC',2,public.current_business_date()-1,
  public.current_business_date()+1,'CALCULATED',null,'1')$$,:'credit'),
  'P0001','CREDIT_EDIT_CONFLICT','credit stale different-field edit rejected');
select throws_ok(format($$select public.update_simple_account(%L,'B',null,null,null,
  'ACCOUNT_PAYABLE',100,public.current_business_date()+10,'1')$$,:'account'),
  'P0001','SIMPLE_ACCOUNT_EDIT_CONFLICT','account stale same-field edit rejected');
select throws_ok(format($$select public.update_simple_account(%L,'Base','Other field',null,null,
  'ACCOUNT_PAYABLE',100,public.current_business_date()+10,'1')$$,:'account'),
  'P0001','SIMPLE_ACCOUNT_EDIT_CONFLICT','account stale different-field edit rejected');
select ok((select title='A' and description is null and edit_revision=2
  from public.credits where id=:'credit'),'credit conflict leaves the row intact');
select ok((select title='A' and description is null and edit_revision=2
  from public.simple_accounts where id=:'account'),'account conflict leaves the row intact');

select public.update_credit(:'credit','Terms',null,null,null,120,0,'PERIODIC',2,
  public.current_business_date()-1,public.current_business_date()+1,'CALCULATED',null,'2');
select public.update_simple_account(:'account','Terms',null,null,null,'ACCOUNT_PAYABLE',
  120,public.current_business_date()+10,'2');
select throws_ok(format($$select public.update_credit(%L,'Stale terms',null,null,null,
  100,0,'PERIODIC',2,public.current_business_date()-1,
  public.current_business_date()+1,'CALCULATED',null,'2')$$,:'credit'),
  'P0001','CREDIT_EDIT_CONFLICT','stale edit cannot restore principal');
select throws_ok(format($$select public.update_simple_account(%L,'Stale terms',null,null,null,
  'ACCOUNT_PAYABLE',100,public.current_business_date()+10,'2')$$,:'account'),
  'P0001','SIMPLE_ACCOUNT_EDIT_CONFLICT','stale edit cannot restore balance');
select is((select principal_amount from public.credits where id=:'credit'),120::numeric,
  'principal remains the new amount');
select is((select sum(total_amount) from public.installments where credit_id=:'credit'),120::numeric,
  'credit schedule remains the new amount');
select ok((select initial_amount=120 and remaining_balance=120
  from public.simple_accounts where id=:'account'),'account terms remain the new amount');
select is((select count(*) from public.financial_events where entity_id=:'credit'
  and event_type='CREDIT_UPDATED'),2::bigint,'credit conflict has no audit event');
select is((select count(*) from public.financial_events where entity_id=:'account'
  and event_type='SIMPLE_ACCOUNT_UPDATED'),2::bigint,'account conflict has no audit event');
select is((select count(*) from public.financial_events where entity_id in (:'credit',:'account')
  and event_type in ('CREDIT_DELETED','SIMPLE_ACCOUNT_DELETED')),0::bigint,
  'no deletion event exists before conflict attempts');
select throws_ok(format('select public.delete_credit(%L,%L)',:'credit','1'),
  'P0001','CREDIT_DELETE_CONFLICT','credit stale delete rejected');
select throws_ok(format('select public.delete_simple_account(%L,%L)',:'account','1'),
  'P0001','SIMPLE_ACCOUNT_DELETE_CONFLICT','account stale delete rejected');
select is((select count(*) from public.financial_events where entity_id in (:'credit',:'account')
  and event_type in ('CREDIT_DELETED','SIMPLE_ACCOUNT_DELETED')),0::bigint,
  'stale deletes emit no audit events');

-- Reschedule is a meaningful version change, including ABA.
select public.reschedule_simple_account(:'account',public.current_business_date()+20,
  'Changed','3',gen_random_uuid());
select is((select edit_revision from public.simple_accounts where id=:'account'),4::bigint,
  'one reschedule advances account revision');
select throws_ok(format('select public.delete_simple_account(%L,%L)',:'account','3'),
  'P0001','SIMPLE_ACCOUNT_DELETE_CONFLICT','reschedule invalidates open delete');
select public.reschedule_simple_account(:'account',public.current_business_date()+10,
  'Back','4',gen_random_uuid());
select is((select edit_revision from public.simple_accounts where id=:'account'),5::bigint,
  'ABA advances revision twice despite restored date');
select throws_ok(format($$select public.update_simple_account(%L,'ABA',null,null,null,
  'ACCOUNT_PAYABLE',120,public.current_business_date()+10,'3')$$,:'account'),
  'P0001','SIMPLE_ACCOUNT_EDIT_CONFLICT','ABA rejects old edit even with matching date');
select public.update_simple_account(:'account','Metadata',null,null,null,'ACCOUNT_PAYABLE',
  120,public.current_business_date()+10,'5');
select ok((select state='rescheduled' and remaining_balance=120 and edit_revision=6
  from public.simple_accounts where id=:'account'),'metadata edit preserves rescheduled state');
select public.update_simple_account(:'account',' Metadata ',null,null,null,'ACCOUNT_PAYABLE',
  120,public.current_business_date()+10,'6');
select is((select edit_revision from public.simple_accounts where id=:'account'),6::bigint,
  'rescheduled account no-op does not advance revision');

-- Payment restrictions still apply even with the current revision; payment
-- alone does not increment the edit revision.
select id as payable from public.installments where credit_id=:'credit'
  and installment_number=1 \gset
select public.pay_installment(:'payable',gen_random_uuid());
select public.pay_simple_account(:'account',10,gen_random_uuid());
select is((select edit_revision from public.credits where id=:'credit'),3::bigint,
  'installment payment does not advance credit revision');
select is((select edit_revision from public.simple_accounts where id=:'account'),6::bigint,
  'partial payment does not advance account revision');
select public.refresh_my_financial_state();
select is((select edit_revision from public.credits where id=:'credit'),3::bigint,
  'financial maintenance does not advance credit revision');
select is((select edit_revision from public.simple_accounts where id=:'account'),6::bigint,
  'financial maintenance does not advance account revision');
select throws_ok(format($$select public.update_credit(%L,'After payment',null,null,null,
  120,0,'PERIODIC',2,public.current_business_date()-1,
  public.current_business_date()+1,'CALCULATED',null,'3')$$,:'credit'),
  'P0001','CREDIT_HAS_PAYMENTS','credit payment blocks current-version edit');
select throws_ok(format($$select public.update_credit(%L,'Terms',null,null,null,
  120,0,'PERIODIC',2,public.current_business_date()-1,
  public.current_business_date()+1,'CALCULATED',null,'3')$$,:'credit'),
  'P0001','CREDIT_HAS_PAYMENTS','credit payment also blocks no-op edit');
select throws_ok(format('select public.delete_credit(%L,%L)',:'credit','3'),
  'P0001','CREDIT_HAS_PAYMENTS','credit payment blocks current-version delete');
select throws_ok(format($$select public.update_simple_account(%L,'After payment',null,null,null,
  'ACCOUNT_PAYABLE',120,public.current_business_date()+10,'6')$$,:'account'),
  'P0001','SIMPLE_ACCOUNT_HAS_PAYMENTS','account payment blocks current-version edit');
select throws_ok(format($$select public.update_simple_account(%L,'Metadata',null,null,null,
  'ACCOUNT_PAYABLE',120,public.current_business_date()+10,'6')$$,:'account'),
  'P0001','SIMPLE_ACCOUNT_HAS_PAYMENTS','account payment also blocks no-op edit');
select throws_ok(format('select public.delete_simple_account(%L,%L)',:'account','6'),
  'P0001','SIMPLE_ACCOUNT_HAS_PAYMENTS','account payment blocks current-version delete');

select set_config('request.jwt.claims',json_build_object(
  'sub',:'other','session_id',:'other_sid','role','authenticated')::text,true);
select throws_ok(format('select public.delete_credit(%L,%L)',:'credit','3'),
  'P0001','CREDIT_NOT_FOUND','foreign credit is invisible to delete RPC');
select throws_ok(format('select public.delete_simple_account(%L,%L)',:'account','6'),
  'P0001','SIMPLE_ACCOUNT_NOT_FOUND','foreign account is invisible to delete RPC');
select throws_ok(format($$select public.update_credit(%L,'Foreign',null,null,null,
  120,0,'PERIODIC',2,public.current_business_date()-1,
  public.current_business_date()+1,'CALCULATED',null,'3')$$,:'credit'),
  'P0001','CREDIT_NOT_FOUND','foreign credit is invisible to edit RPC');
select throws_ok(format($$select public.update_simple_account(%L,'Foreign',null,null,null,
  'ACCOUNT_PAYABLE',120,public.current_business_date()+10,'6')$$,:'account'),
  'P0001','SIMPLE_ACCOUNT_NOT_FOUND','foreign account is invisible to edit RPC');

select set_config('request.jwt.claims',json_build_object(
  'sub',:'owner','session_id',:'sid','role','authenticated')::text,true);
select public.create_credit('Delete',null,null,null,20,0,'PERIODIC',2,
  public.current_business_date()-1,public.current_business_date()+1) as deletable_credit \gset
select public.create_simple_account('Delete',null,null,null,'ACCOUNT_PAYABLE',20,
  public.current_business_date()+10,0,null,gen_random_uuid()) as deletable_account \gset
select public.delete_credit(:'deletable_credit','1');
select public.delete_simple_account(:'deletable_account','1');
select is((select count(*) from public.credits where id=:'deletable_credit'),0::bigint,
  'current-version credit delete succeeds');
select is((select count(*) from public.simple_accounts where id=:'deletable_account'),0::bigint,
  'current-version account delete succeeds');
select public.create_credit('Settle',null,null,null,20,0,'PERIODIC',2,
  public.current_business_date()-1,public.current_business_date()+1) as settled_credit \gset
select public.settle_credit(:'settled_credit',gen_random_uuid(),20,'20','20');
select is((select edit_revision from public.credits where id=:'settled_credit'),1::bigint,
  'settlement does not advance credit revision');
select throws_ok(format('select public.delete_credit(%L,%L)',:'settled_credit','1'),
  'P0001','CREDIT_NOT_DELETABLE','settlement still prevents current-version delete');
select throws_ok(format($$select public.update_credit(%L,'After settle',null,null,null,
  20,0,'PERIODIC',2,public.current_business_date()-1,
  public.current_business_date()+1,'CALCULATED',null,'1')$$,:'settled_credit'),
  'P0001','CREDIT_NOT_EDITABLE','settlement still prevents current-version edit');
select * from finish();
rollback;

begin;
select no_plan();

select gen_random_uuid() as owner, gen_random_uuid() as stranger,
  gen_random_uuid() as sid, gen_random_uuid() as receipt_key \gset
insert into auth.users(id,email,raw_user_meta_data)
select id, id || '@income-receipt.test',
  '{"legal":{"adult":true,"accepted":true,"authorized":true,"terms":"1","privacy":"1"}}'::jsonb
from (values (:'owner'::uuid), (:'stranger'::uuid)) users(id);
insert into auth.sessions(id,user_id) values (:'sid', :'owner');
insert into public.incomes(user_id,title,amount,scheduled_date)
values (:'stranger','Ajeno',10,public.current_business_date()) returning id as other \gset
select set_config('request.jwt.claims', json_build_object(
  'sub', :'owner', 'session_id', :'sid', 'role', 'authenticated')::text, true);
set local role authenticated;
select public.create_income('Exacto',null,null,999999999999.99,public.current_business_date()) as income \gset
select throws_ok(format('select public.receive_income(%L::uuid)', :'income'),
  '42883', null, 'the legacy signature cannot be called');
select throws_ok(format('select public.receive_income(%L,''10'',gen_random_uuid())', :'other'),
  'P0001','INCOME_NOT_FOUND','ownership enforced');
select throws_ok(format('select public.receive_income(%L,''10'',gen_random_uuid())', gen_random_uuid()),
  'P0001','INCOME_NOT_FOUND','missing and other-owned income are indistinguishable');
select throws_ok(format('select public.receive_income(%L,%L,%L)', :'income', invalid, :'receipt_key'),
  'P0001','INVALID_AMOUNT','rejects invalid expected amount: ' || coalesce(invalid,'NULL'))
from (values (null), ('0.00'), ('-1'), ('1e2'), ('NaN'), ('Infinity'), (' 2'), ('2,10'), ('2.001'), ('1000000000000.00')) bad(invalid);
select throws_ok(format('select public.receive_income(%L,''999999999999.98'',%L)', :'income', :'receipt_key'),
  'P0001','INCOME_AMOUNT_CHANGED','one cent difference is rejected at the upper limit');
select is((select state::text from public.incomes where id=:'income'),'pending','rejection leaves it pending');
reset role;
select is((select count(*) from public.financial_requests where user_id=:'owner' and request_id=:'receipt_key'),
  0::bigint,'no failed confirmation receipt');
select is((select count(*) from public.financial_events where entity_id=:'income' and event_type='INCOME_RECEIVED'),
  0::bigint,'no failed confirmation event');

-- Force an error on the last write, after the transition and event.
create function pg_temp.fail_income_receipt() returns trigger language plpgsql as $$
begin
  raise exception 'TEST_RECEIPT_WRITE_FAILED';
end;
$$;
create trigger test_income_receipt_failure before insert on public.financial_requests
for each row when (new.operation = 'receive_income') execute function pg_temp.fail_income_receipt();
set local role authenticated;
select throws_ok(format('select public.receive_income(%L,''999999999999.99'',%L)', :'income', :'receipt_key'),
  'P0001','TEST_RECEIPT_WRITE_FAILED','a failed final write aborts the operation');
reset role;
drop trigger test_income_receipt_failure on public.financial_requests;
select is((select state::text from public.incomes where id=:'income'),'pending','transition rolled back');
select is((select count(*) from public.financial_events where entity_id=:'income' and event_type='INCOME_RECEIVED'),
  0::bigint,'event rolled back');

set local role authenticated;
select is(public.receive_income(:'income','999999999999.99',:'receipt_key'),:'income'::uuid,'exact amount accepted');
select is(public.receive_income(:'income','0999999999999.99',:'receipt_key'),:'income'::uuid,'equivalent numeric text replays');
select throws_ok(format('select public.receive_income(%L,''999999999999.98'',%L)', :'income', :'receipt_key'),
  'P0001','IDEMPOTENCY_KEY_REUSED','same key with other amount is rejected');
select throws_ok(format('select public.receive_income(%L,''999999999999.99'',%L)', :'other', :'receipt_key'),
  'P0001','IDEMPOTENCY_KEY_REUSED','same key with other income is rejected');
select throws_ok(format('select public.receive_income(%L,''999999999999.99'',gen_random_uuid())', :'income'),
  'P0001','INCOME_ALREADY_RECEIVED','a new intent cannot claim the prior operation');
select public.update_income(:'income','Editado',null,null,10,public.current_business_date(),false,null,'2',true);
select is(public.receive_income(:'income','999999999999.99',:'receipt_key'),:'income'::uuid,'replay survives editing the amount');
select public.delete_income(:'income','3',true);
select is(public.receive_income(:'income','999999999999.99',:'receipt_key'),:'income'::uuid,'replay survives deletion');
reset role;
select is((select count(*) from public.financial_requests where user_id=:'owner' and request_id=:'receipt_key'),
  1::bigint,'one durable receipt');
select is((select count(*) from public.financial_events where entity_id=:'income' and event_type='INCOME_RECEIVED'),
  1::bigint,'one receipt event');
select is((select (details->>'amount')::numeric from public.financial_events where entity_id=:'income' and event_type='INCOME_RECEIVED'),
  999999999999.99::numeric,'event retains exact original amount');
select * from finish();
rollback;

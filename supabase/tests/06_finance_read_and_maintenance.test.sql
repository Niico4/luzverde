begin;
select no_plan();
select gen_random_uuid() as owner, gen_random_uuid() as other \gset
insert into auth.users (id,email,raw_user_meta_data) values
  (:'owner', :'owner' || '@test.example', '{}'), (:'other', :'other' || '@test.example', '{}');

set local role authenticated;
select set_config('request.jwt.claim.sub', :'owner', true);
select public.create_income('Solo mío', null, null, 100.49, public.current_business_date()) as income \gset
select public.create_simple_account('Mi cuenta',null,null,null,'ACCOUNT_PAYABLE',100,
  public.current_business_date()+1) as own_account \gset
select public.create_credit('Mi crédito',null,null,null,100,0,'PERIODIC',1,
  public.current_business_date()-10,public.current_business_date()-1) as own_credit \gset
select public.reschedule_simple_account(:'own_account',public.current_business_date()+2,null);

select set_config('request.jwt.claim.sub', :'other', true);
select public.create_income('Ajeno',null,null,10,public.current_business_date());
select public.create_simple_account('Otra cuenta',null,null,null,'ACCOUNT_PAYABLE',10,
  public.current_business_date()+2) as other_account \gset

reset role;
update public.simple_accounts set due_date = public.current_business_date()-1
where id in (:'own_account', :'other_account');

set local role authenticated;
select set_config('request.jwt.claim.sub', :'owner', true);
select is(jsonb_array_length(public.get_income_snapshot()->'incomes'),1,'income snapshot observes caller RLS');
select is(public.get_income_snapshot()->'incomes'->0->'amount','"100.49"'::jsonb,'income snapshot preserves decimal text');
select ok(not (public.get_income_snapshot() ?| array['payments','credits','accounts','installments']),
  'income snapshot excludes the rest of the ledger');
select ok(not has_function_privilege(current_user, 'public.mark_financial_overdue(date,uuid)', 'EXECUTE'),
  'authenticated cannot call the internal overdue helper');
select ok(not has_function_privilege(current_user, 'public.run_daily_maintenance(date,integer)', 'EXECUTE'),
  'authenticated cannot call the global entry point');
select public.refresh_my_financial_state() as refreshed \gset
select is((:'refreshed'::jsonb->>'installments_overdue')::int,1,'per-user refresh reports its overdue installment');
select is((:'refreshed'::jsonb->>'accounts_overdue')::int,1,'per-user refresh includes rescheduled accounts');
select is((select state::text from public.installments where credit_id = :'own_credit'),'overdue','own installment transitions');
select is((select state::text from public.simple_accounts where id = :'own_account'),'overdue','own account transitions');

reset role;
select is((select state::text from public.simple_accounts where id = :'other_account'),'pending','other account untouched by per-user refresh');
set local role service_role;
select public.run_daily_maintenance(public.current_business_date(),30) as daily \gset
select is((:'daily'::jsonb->>'accounts_overdue')::int,1,'service-role maintenance transitions remaining accounts');
reset role;
select is((select state::text from public.simple_accounts where id = :'other_account'),'overdue','global maintenance reaches the second owner');

select * from finish();
rollback;

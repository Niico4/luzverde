begin;
select no_plan();
select gen_random_uuid() as owner, gen_random_uuid() as other \gset
insert into auth.users (id,email,raw_user_meta_data) values
  (:'owner', :'owner' || '@test.example', '{"legal":{"adult":true,"accepted":true,"authorized":true,"terms":"1","privacy":"1"}}'), (:'other', :'other' || '@test.example', '{"legal":{"adult":true,"accepted":true,"authorized":true,"terms":"1","privacy":"1"}}');

insert into auth.sessions (id,user_id) values (gen_random_uuid(),:'owner') returning id as owner_session \gset
insert into auth.sessions (id,user_id) values (gen_random_uuid(),:'other') returning id as other_session \gset
set local role authenticated;
select set_config('request.jwt.claims',json_build_object('sub',:'owner','session_id',:'owner_session','role','authenticated')::text,true);
select public.create_income('Solo mío', null, null, 100.49, public.current_business_date()) as income \gset
select public.create_simple_account('Mi cuenta',null,null,null,'ACCOUNT_PAYABLE',100,
  public.current_business_date()+1) as own_account \gset
select public.create_credit('Mi crédito',null,null,null,100,0,'PERIODIC',1,
  public.current_business_date()-10,public.current_business_date()-1) as own_credit \gset
select public.reschedule_simple_account(:'own_account',public.current_business_date()+2,null,'1');

select set_config('request.jwt.claims',json_build_object('sub',:'other','session_id',:'other_session','role','authenticated')::text,true);
select public.create_income('Ajeno',null,null,10,public.current_business_date());
select public.create_simple_account('Otra cuenta',null,null,null,'ACCOUNT_PAYABLE',10,
  public.current_business_date()+2) as other_account \gset

reset role;
update public.simple_accounts set due_date = public.current_business_date()-1
where id in (:'own_account', :'other_account');

set local role authenticated;
select set_config('request.jwt.claims',json_build_object('sub',:'owner','session_id',:'owner_session','role','authenticated')::text,true);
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
-- Global maintenance is intentionally cross-user, so the expected counter is
-- every pending overdue account in the database, not only this fixture.
select count(*) as overdue_candidates from public.simple_accounts
where state in ('pending','rescheduled')
  and due_date < public.current_business_date()
  and remaining_balance > 0 \gset
set local role service_role;
select public.run_daily_maintenance(public.current_business_date(),30) as daily \gset
select is((:'daily'::jsonb->>'accounts_overdue')::int,:'overdue_candidates'::int,
  'service-role maintenance transitions every pending overdue account');
select is(:'daily'::jsonb->>'status','success','global success is explicitly discriminated');
reset role;
select is((select summary from public.automation_runs where id=(:'daily'::jsonb->>'run_id')::uuid
  and status='success' and error is null),
  :'daily'::jsonb - 'status' - 'run_id','successful counters match the stored summary');
select is((select state::text from public.simple_accounts where id = :'other_account'),'overdue','global maintenance reaches the second owner');

-- Transaction-only clock. January 31 is inside the month but outside four weeks.
create or replace function public.current_business_date() returns date
language sql stable as $$ select date '2028-01-01' $$;
set local role authenticated;
select set_config('request.jwt.claims',json_build_object('sub',:'other','session_id',:'other_session','role','authenticated')::text,true);
select public.create_income('Otra serie',null,null,12,'2028-01-01',true,'WEEKLY') as other_root \gset
reset role;
select public.generate_recurring_incomes('2028-01-01',7,:'other');
create temp table other_series_before as
  select * from public.incomes where id=:'other_root' or parent_recurring_id=:'other_root';

set local role authenticated;
select set_config('request.jwt.claims',json_build_object('sub',:'owner','session_id',:'owner_session','role','authenticated')::text,true);
select public.create_income('Semanal',null,null,100.25,'2028-01-01',true,'WEEKLY',true) as weekly \gset
select public.create_income('Cierre',null,null,17,'2027-12-31',true,'MONTHLY') as monthly \gset
select public.refresh_my_financial_state();
select is((select array_agg(scheduled_date order by scheduled_date) from public.incomes
  where parent_recurring_id=:'weekly' and state='pending' and amount=100.25),
  array[date '2028-01-08',date '2028-01-15',date '2028-01-22',date '2028-01-29'],
  'individual maintenance materializes four weekly pending incomes before the cron');
select is((select scheduled_date from public.incomes where parent_recurring_id=:'monthly'),
  date '2028-01-31','individual maintenance includes the final day of a 31-day month');
reset role;
select set_eq('select * from other_series_before',format(
  'select * from public.incomes where id=%L or parent_recurring_id=%L', :'other_root', :'other_root'),
  'individual refresh neither generates nor changes the other user''s series');

create temp table children_before as select * from public.incomes where parent_recurring_id=:'weekly';
create temp table events_before as select * from public.financial_events
  where event_type='INCOME_GENERATED' and details->>'parent_recurring_id'=:'weekly';
select is((select count(*) from events_before),4::bigint,'one generation event per weekly period');
set local role authenticated;
select public.update_income(:'weekly','Nueva tarifa',null,null,125,'2028-01-04',true,'WEEKLY','1',true);
select is((public.refresh_my_financial_state()->>'incomes_generated')::int,0,
  'repeating individual maintenance creates no new periods');
reset role;
select public.run_daily_maintenance();
select set_eq('select * from children_before',format(
  'select * from public.incomes where parent_recurring_id=%L', :'weekly'),
  'root edit and both maintenance paths preserve materialized children including IDs and amounts');
select set_eq('select * from events_before',format(
  $$select * from public.financial_events where event_type='INCOME_GENERATED' and details->>'parent_recurring_id'=%L$$,
  :'weekly'),'repeat and global maintenance preserve generation events');

create temp table covered_root_before as
  select ctid as row_version, generated_through, last_generated_at, updated_at
  from public.incomes where id = :'weekly';
select is(public.generate_recurring_incomes('2028-01-01', 30, :'owner'), 0,
  'covered roots have no further occurrences');
select results_eq(
  format('select ctid, generated_through, last_generated_at, updated_at from public.incomes where id=%L', :'weekly'),
  'select * from covered_root_before',
  'covered root retains its physical row and timestamps');

set local role authenticated;
select id as removed from public.incomes where parent_recurring_id=:'weekly' and generated_period='2028-01-08' \gset
select public.delete_income(:'removed','1');
select public.refresh_my_financial_state();
select is((select count(*) from public.incomes where parent_recurring_id=:'weekly' and generated_period='2028-01-08'),
  0::bigint,'deleted occurrence is not regenerated');

reset role;
-- Simulate a cursor behind committed generation history, including the
-- deleted child, without deleting the ledger events.
update public.incomes set generated_through = recurrence_anchor where id = :'weekly';
select is(public.generate_recurring_incomes('2028-01-01', 30, :'owner'), 0,
  'generation history permits advancing without reinserting any child');
select is((select generated_through from public.incomes where id = :'weekly'),
  '2028-01-29'::date, 'cursor advances across existing and deleted periods');
select is((select count(*) from public.incomes where parent_recurring_id = :'weekly'),
  3::bigint, 'the deleted child stays deleted');

insert into public.incomes (user_id, title, amount, scheduled_date, is_recurring, recurring_frequency)
values (:'owner', 'Future root', 10, '2040-01-01', true, 'MONTHLY')
returning id as future_root \gset
select is(public.generate_recurring_incomes('2028-01-01', 30, :'owner'), 0,
  'initializing a future root does not create a child');
select is((select generated_through from public.incomes where id = :'future_root'),
  '2040-01-01'::date, 'future root initializes to the contractual anchor');

insert into public.incomes (user_id, title, amount, scheduled_date, is_recurring, recurring_frequency)
values (:'owner', 'Backlog', 10, '2000-01-01', true, 'WEEKLY')
returning id as backlog_root \gset
select is(public.generate_recurring_incomes('2028-01-01', 30, :'owner'), 500,
  'one call processes at most 500 periods per root');
select is((select generated_through from public.incomes where id = :'backlog_root'),
  '2000-01-01'::date + 500 * 7, 'the bounded run persists the 500th period');

select * from finish();
rollback;

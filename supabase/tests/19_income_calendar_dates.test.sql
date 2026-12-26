begin;

select no_plan();

select gen_random_uuid() as owner, gen_random_uuid() as stranger, gen_random_uuid() as session_id \gset
insert into auth.users(id,email,raw_user_meta_data)
select id, id || '@income-calendar.test',
  '{"legal":{"adult":true,"accepted":true,"authorized":true,"terms":"1","privacy":"1"}}'::jsonb
from (values (:'owner'::uuid), (:'stranger'::uuid)) users(id);
insert into auth.sessions(id,user_id) values (:'session_id', :'owner');
select set_config('request.jwt.claims', json_build_object(
  'sub', :'owner', 'session_id', :'session_id', 'role', 'authenticated')::text, true);

set local role authenticated;
select public.create_income('Lower bound',null,null,10,date '0001-01-01',
  false,null,true) as low \gset
select is((select received_business_date from public.incomes where id=:'low'),
  date '0001-01-01', 'lower bound is also valid as a historical receipt date');
select public.create_income('Upper bound',null,null,10,date '9999-12-31') as high \gset
select is((select scheduled_date from public.incomes where id=:'high'),
  date '9999-12-31', 'upper bound is accepted for a pending income');
select public.update_income(:'high','Edited',null,null,10,date '0001-01-01',false,null,'1');
select is((select scheduled_date from public.incomes where id=:'high'),
  date '0001-01-01', 'editing accepts the lower bound');
select public.update_income(:'high','Edited',null,null,10,date '9999-12-31',false,null,'2');
select is((select scheduled_date from public.incomes where id=:'high'),
  date '9999-12-31', 'editing accepts the upper bound');

select throws_ok(format(
  'select public.create_income(''Invalid'',null,null,10,%L,true,''MONTHLY'')', bad_date),
  '23514', null, 'create rejects ' || bad_date)
from (values ('infinity'), ('-infinity'), ('0001-12-31 BC'), ('10000-01-01')) dates(bad_date);
select throws_ok(format(
  'select public.update_income(%L,''Invalid'',null,null,10,%L,false,null,''3'')', :'high', bad_date),
  '23514', null, 'update rejects ' || bad_date)
from (values ('infinity'), ('-infinity'), ('0001-12-31 BC'), ('10000-01-01')) dates(bad_date);
select is((select scheduled_date from public.incomes where id=:'high'),
  date '9999-12-31', 'rejected edits preserve the original date');

select public.create_income('Weekly',null,null,10,date '9999-12-24',true,'WEEKLY') as weekly \gset
select public.create_income('Semimonthly',null,null,10,date '9999-12-15',true,'SEMIMONTHLY') as semi \gset
select public.create_income('Monthly',null,null,10,date '9999-10-31',true,'MONTHLY') as monthly \gset
select public.create_income('Already exhausted',null,null,10,date '9999-12-31',true,'MONTHLY') as exhausted \gset
reset role;

select is(public.next_series_occurrence('2028-01-31','2028-01-31','MONTHLY'),
  date '2028-02-29', 'monthly recurrence clamps to leap day');
select is(public.next_series_occurrence('2028-01-31','2028-02-29','MONTHLY'),
  date '2028-03-31', 'monthly recurrence returns to the original anchor');
select is(public.next_series_occurrence('2028-02-15','2028-02-15','SEMIMONTHLY'),
  date '2028-02-29', 'semimonthly recurrence uses the last day of leap February');
select is(public.next_series_occurrence('2028-02-15','2028-02-29','SEMIMONTHLY'),
  date '2028-03-15', 'semimonthly recurrence advances to the fifteenth');
select is(public.next_series_occurrence('2028-02-22','2028-02-22','WEEKLY'),
  date '2028-02-29', 'weekly recurrence advances by seven days');
select is(public.next_series_occurrence('infinity','infinity','MONTHLY'),
  null::date, 'invalid legacy anchor never reaches calendar arithmetic');
select is(public.next_series_occurrence('2028-01-31','-infinity','MONTHLY'),
  null::date, 'invalid legacy cursor never reaches calendar arithmetic');

-- Simulate legacy corruption only within this rolled-back test. The validated
-- constraint would prevent inserting this row in a migrated database.
alter table public.incomes drop constraint incomes_calendar_dates_valid;
insert into public.incomes(user_id,title,amount,scheduled_date,is_recurring,recurring_frequency)
values (:'owner','Invalid legacy series',10,'infinity',true,'MONTHLY')
returning id as bad_root \gset
insert into public.incomes(user_id,title,amount,scheduled_date,is_recurring,recurring_frequency)
values (:'stranger','Other owner series',10,'9999-12-24',true,'WEEKLY')
returning id as other_root \gset

select is(public.generate_recurring_incomes('9999-12-31',14,:'owner'),4,
  'generates valid periods despite an invalid root and a horizon extending beyond the calendar');
select is((select count(*) from public.incomes
  where parent_recurring_id in (:'weekly', :'semi', :'monthly')
    and generated_period=date '9999-12-31'),3::bigint,
  'all three frequencies generate the last representable period');
select is((select min(generated_period) from public.incomes where parent_recurring_id=:'monthly'),
  date '9999-11-30', 'monthly schedule clamps November before returning to the 31st');
select is((select count(*) from public.incomes
  where parent_recurring_id in (:'bad_root', :'exhausted', :'other_root')),0::bigint,
  'invalid, exhausted and other owners’ roots do not generate');
select is((select generated_through from public.incomes where id=:'bad_root'),
  null::date, 'invalid root is left untouched');
select is(public.generate_recurring_incomes('9999-12-31',14,:'owner'),0,
  'replaying generation produces no duplicate periods');
select is((select count(*) from public.financial_events where user_id=:'owner'
  and event_type='INCOME_GENERATED'),4::bigint,'each generated period has one event');

set local role authenticated;
select is((select count(*) from public.incomes where id=:'other_root'),0::bigint,
  'another owner’s root is not visible');
select throws_ok(format(
  'select public.update_income(%L,''Other'',null,null,10,''9999-12-25'',true,''WEEKLY'',''1'')', :'other_root'),
  'P0001','INCOME_NOT_FOUND','another owner’s root cannot be edited');

select * from finish();
rollback;

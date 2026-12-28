begin;
select no_plan();
select gen_random_uuid() as owner, gen_random_uuid() as sid,
  public.current_business_date() as today \gset
insert into auth.users(id,email,raw_user_meta_data)
values (:'owner', :'owner' || '@income-noop.test',
  '{"legal":{"adult":true,"accepted":true,"authorized":true,"terms":"1","privacy":"1"}}');
insert into auth.sessions(id,user_id) values (:'sid', :'owner');
select set_config('request.jwt.claims', json_build_object(
  'sub', :'owner', 'session_id', :'sid', 'role', 'authenticated')::text, true);
set local role authenticated;

select public.create_income('Original',null,null,10,:'today') as income \gset
select updated_at as original_updated_at from public.incomes where id=:'income' \gset

reset role;
create function pg_temp.reject_income_update() returns trigger language plpgsql as $$
begin
  raise exception 'UNNECESSARY_INCOME_UPDATE';
end;
$$;
create trigger test_noop_income_update before update on public.incomes
for each row execute function pg_temp.reject_income_update();
set local role authenticated;

select is(public.update_income(:'income',' Original ','  ',null,10.00,:'today',false,null,'1'),
  :'income'::uuid,'normalized equivalent values return the existing income');
select is((select updated_at from public.incomes where id=:'income'),
  :'original_updated_at'::timestamptz,'no-op preserves updated_at');
select is((select edit_revision from public.incomes where id=:'income'),
  1::bigint,'no-op preserves the edit revision');
select is((select count(*) from public.financial_events
    where entity_id=:'income' and event_type='INCOME_UPDATED'),
  0::bigint,'no-op does not append an update event');
select throws_ok(format(
  'select public.update_income(%L,''Original'',null,null,10,%L,false,null,''2'')',
  :'income', :'today'),
  'P0001','INCOME_EDIT_CONFLICT','stale revision is rejected even for identical values');
select throws_ok(format(
  'select public.update_income(%L,''Original'',null,null,10,%L,true,''WEEKLY'',''1'')',
  :'income', :'today'),
  'P0001','RECURRENCE_CHANGE_REQUIRES_NEW_SERIES','recurrence guards still run before no-op detection');

reset role;
drop trigger test_noop_income_update on public.incomes;
set local role authenticated;
select is(public.update_income(:'income','Changed',null,null,11,:'today',false,null,'1'),
  :'income'::uuid,'effective edit returns the income');
select is((select edit_revision from public.incomes where id=:'income'),
  2::bigint,'effective edit advances the revision');
select is((select amount from public.incomes where id=:'income'),
  11.00::numeric,'effective edit persists the amount');
select is((select count(*) from public.financial_events
    where entity_id=:'income' and event_type='INCOME_UPDATED'),
  1::bigint,'effective edit records one update event');

select public.receive_income(:'income','11.00',gen_random_uuid());
select throws_ok(format(
  'select public.update_income(%L,''Changed'',null,null,11,%L,false,null,''3'')',
  :'income', :'today'),
  'P0001','RECEIVED_INCOME_REQUIRES_CONFIRMATION','received income still requires confirmation for a no-op');
select is(public.update_income(:'income','Changed',null,null,11,:'today',false,null,'3',true),
  :'income'::uuid,'confirmed received income can be a no-op');
select is((select edit_revision from public.incomes where id=:'income'),
  3::bigint,'confirmed no-op does not change received income revision');
select is((select count(*) from public.financial_events
    where entity_id=:'income' and event_type='INCOME_UPDATED'),
  1::bigint,'confirmed received no-op emits no event');
select is(public.update_income(:'income','Changed',null,null,12,:'today',false,null,'3',true),
  :'income'::uuid,'confirmed effective edit still succeeds');
select is((select edit_revision from public.incomes where id=:'income'),
  4::bigint,'confirmed effective edit advances the revision');
select is((select received_business_date from public.incomes where id=:'income'),
  :'today'::date,'effective edit retains the receipt date');
select is((select count(*) from public.financial_events
    where entity_id=:'income' and event_type='INCOME_UPDATED'),
  2::bigint,'confirmed effective edit emits one event');

select public.create_income('Serie',null,null,10,:'today'::date-7,true,'WEEKLY') as root \gset
select public.refresh_my_financial_state();
select count(*) as children_before from public.incomes where parent_recurring_id=:'root' \gset
select ok(:'children_before'::bigint > 0,'recurring root has materialized occurrences');
select is(public.update_income(:'root',' Serie ',null,null,10.00,:'today'::date-7,true,'WEEKLY','1'),
  :'root'::uuid,'normalized recurring root no-op returns its id');
select is((select count(*) from public.incomes where parent_recurring_id=:'root'),
  :'children_before'::bigint,'recurring no-op does not rewrite materialized occurrences');
select is((select count(*) from public.financial_events
    where entity_id=:'root' and event_type='INCOME_UPDATED'),
  0::bigint,'recurring no-op emits no update event');
select is(public.update_income(:'root','Serie editada',null,null,20,:'today'::date-7,true,'WEEKLY','1'),
  :'root'::uuid,'effective recurring root edit still succeeds');
select is((select edit_revision from public.incomes where id=:'root'),
  2::bigint,'effective recurring edit advances its revision');
select ok((select bool_and(amount=10 and edit_revision=1) from public.incomes
    where parent_recurring_id=:'root'),
  'effective recurring edit preserves existing materialized occurrences');
select is((select count(*) from public.financial_events
    where entity_id=:'root' and event_type='INCOME_UPDATED'),
  1::bigint,'effective recurring edit emits one event');

select * from finish();
rollback;

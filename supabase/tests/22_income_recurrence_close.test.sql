begin;
select no_plan();
select gen_random_uuid() as owner, gen_random_uuid() as sid,
  gen_random_uuid() as other, gen_random_uuid() as other_sid,
  public.current_business_date() as today \gset
insert into auth.users(id,email,raw_user_meta_data)
select id,id || '@close-series.test',
  '{"legal":{"adult":true,"accepted":true,"authorized":true,"terms":"1","privacy":"1"}}'::jsonb
from (values (:'owner'::uuid), (:'other'::uuid)) users(id);
insert into auth.sessions(id,user_id) values (:'sid',:'owner'), (:'other_sid',:'other');
select set_config('request.jwt.claims',json_build_object(
  'sub',:'owner','session_id',:'sid','role','authenticated')::text,true);
set local role authenticated;
select public.create_income('Future root',null,null,10,:'today'::date+1,true,'WEEKLY') as root \gset
select public.create_income('Today root',null,null,10,:'today',true,'WEEKLY') as today_root \gset
select public.create_income('Overdue root',null,null,10,:'today'::date-1,true,'WEEKLY') as overdue_root \gset
select public.create_income('Received root',null,null,10,:'today'::date-2,true,'WEEKLY',true) as received_root \gset
reset role;

-- An edited occurrence can have a scheduled date different from its period.
insert into public.incomes(user_id,title,amount,scheduled_date,is_recurring,recurring_frequency,parent_recurring_id,generated_period)
values (:'owner','Future',11.01,:'today'::date+8,true,'WEEKLY',:'root',:'today'::date+8)
returning id as future_child \gset
insert into public.incomes(user_id,title,amount,scheduled_date,is_recurring,recurring_frequency,parent_recurring_id,generated_period)
values (:'owner','Today',12.02,:'today',true,'WEEKLY',:'root',:'today'::date+15)
returning id as today_child \gset
insert into public.incomes(user_id,title,amount,scheduled_date,is_recurring,recurring_frequency,parent_recurring_id,generated_period)
values (:'owner','Overdue',13.03,:'today'::date-1,true,'WEEKLY',:'root',:'today'::date+22)
returning id as overdue_child \gset
insert into public.incomes(user_id,title,amount,scheduled_date,is_recurring,recurring_frequency,parent_recurring_id,generated_period,state,received_at,received_business_date)
values (:'owner','Received',14.04,:'today'::date-3,true,'WEEKLY',:'root',:'today'::date+29,'received',now(),:'today')
returning id as received_child \gset

-- Root deletion is the final write; failure must roll back children and audit.
create function pg_temp.fail_close() returns trigger language plpgsql as $$
begin
  raise exception 'TEST_CLOSE_FAILED';
end;
$$;
create trigger test_close_failure before delete on public.incomes
for each row when (old.is_recurring and old.parent_recurring_id is null)
execute function pg_temp.fail_close();
set local role authenticated;
select throws_ok(format('select public.end_income_recurrence(%L)', :'root'),
  'P0001','TEST_CLOSE_FAILED','failure on root deletion rolls back the close');
select is((select count(*) from public.incomes where parent_recurring_id=:'root' and edit_revision=1),
  4::bigint,'children and revisions rolled back');
select is((select count(*) from public.financial_events where entity_id=:'root' and details @> '{"recurrence_ended":true}'),
  0::bigint,'audit rolled back');
reset role;
drop trigger test_close_failure on public.incomes;

set local role authenticated;
select is(public.end_income_recurrence(:'root'), '{"root_deleted":true,"already_finalized":false}'::jsonb,'future pending root is removed');
select is(public.end_income_recurrence(:'root'), '{"root_deleted":true,"already_finalized":true}'::jsonb,'deleted root replay uses audit');
select is((select count(*) from public.incomes where id in (:'root', :'today_child', :'future_child')),
  0::bigint,'root and pending children from today onward are removed');
select is((public.get_finance_overview_snapshot()->'registered'->>'inflow')::numeric,
  24.04::numeric,'Finance retains received cash after closing');
with week as (
  select public.get_agenda_week_snapshot(date_trunc('week', :'today'::date)::date)->'incomes' as rows
)
select ok(
  rows @> jsonb_build_array(jsonb_build_object(
    'id', :'received_child', 'received_business_date', :'today', 'state', 'received'))
  and not rows @> jsonb_build_array(jsonb_build_object('id', :'today_child')),
  'Agenda keeps receipt by effective date and omits deleted child')
from week;
select is((select count(*) from public.incomes where id in (:'overdue_child', :'received_child')
  and parent_recurring_id is null and not is_recurring and recurring_frequency is null and edit_revision=2),
  2::bigint,'preserved children are inactive and revised once');
select ok((select state='pending' and amount=13.03 and scheduled_date=:'today'::date-1
  and generated_period=:'today'::date+22 from public.incomes where id=:'overdue_child'),
  'overdue occurrence preserves financial fields and its original period');
select ok((select state='received' and amount=14.04 and scheduled_date=:'today'::date-3
  and received_business_date=:'today'::date and generated_period=:'today'::date+29
  from public.incomes where id=:'received_child'),'received occurrence preserves cash date and history');
select throws_ok(format('select public.update_income(%L,''Stale'',null,null,13.03,%L,true,''WEEKLY'',''1'')',
  :'overdue_child', :'today'),'P0001','INCOME_EDIT_CONFLICT','detached child rejects stale edits');
select is((select count(*) from public.financial_events where user_id=:'owner' and entity_id=:'root'
  and details @> '{"recurrence_ended":true}' and details->>'business_date'=:'today'
  and (details->>'root_deleted')::boolean
  and details->'preserved_occurrence_ids' @> jsonb_build_array(:'overdue_child', :'received_child')
  and details->'removed_occurrences' @> jsonb_build_array(
    jsonb_build_object('id', :'today_child', 'amount', '12.02'),
    jsonb_build_object('id', :'future_child', 'amount', '11.01'))),
  1::bigint,'one durable event reconciles both sets of occurrences at the Bogotá cutoff');

select is(public.end_income_recurrence(id), '{"root_deleted":false,"already_finalized":false}'::jsonb,
  title || ' is preserved') from public.incomes where id in (:'today_root', :'overdue_root', :'received_root');
select is(public.end_income_recurrence(:'today_root'), '{"root_deleted":false,"already_finalized":true}'::jsonb,'preserved root replay');
select is((select count(*) from public.incomes where id in (:'today_root', :'overdue_root', :'received_root')
  and not is_recurring and edit_revision=2 and recurrence_ended_at is not null),
  3::bigint,'retained roots deactivate and receive one revision');
select ok((select state='received' and amount=10 and received_business_date=:'today'::date-2
  from public.incomes where id=:'received_root'),'received root preserves its cash');
reset role;
select is(public.generate_recurring_incomes(:'today',30,:'owner'),0,'closed and detached series do not regenerate');
select set_config('request.jwt.claims',json_build_object(
  'sub',:'other','session_id',:'other_sid','role','authenticated')::text,true);
set local role authenticated;
select throws_ok(format('select public.end_income_recurrence(%L)', :'root'),
  'P0001','INCOME_NOT_FOUND','deleted root replay is owner scoped');
select throws_ok(format('select public.end_income_recurrence(%L)', :'today_root'),
  'P0001','INCOME_NOT_FOUND','retained root is owner scoped');
select throws_ok('select public.end_income_recurrence(gen_random_uuid())',
  'P0001','INCOME_NOT_FOUND','arbitrary missing UUID is not a replay');
select * from finish();
rollback;

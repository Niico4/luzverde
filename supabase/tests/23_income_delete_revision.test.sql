begin;
select no_plan();

select gen_random_uuid() as owner, gen_random_uuid() as other,
  gen_random_uuid() as owner_session, gen_random_uuid() as other_session,
  public.current_business_date() as today,
  date_trunc('week', public.current_business_date()::timestamp)::date as monday \gset
insert into auth.users(id,email,raw_user_meta_data)
select id, id || '@delete-revision.test',
  '{"legal":{"adult":true,"accepted":true,"authorized":true,"terms":"1","privacy":"1"}}'::jsonb
from (values (:'owner'::uuid), (:'other'::uuid)) users(id);
insert into auth.sessions(id,user_id) values
  (:'owner_session', :'owner'), (:'other_session', :'other');
select set_config('request.jwt.claims', json_build_object(
  'sub', :'owner', 'session_id', :'owner_session', 'role', 'authenticated')::text, true);
set local role authenticated;

-- ---------------------------------------------------------------------------
-- Current revision deletes once and records the deleted version.
-- ---------------------------------------------------------------------------
select public.create_income('Eliminar vigente',null,null,123.45,:'today'::date) as target \gset
select ok(exists(
  select from jsonb_array_elements(public.get_income_snapshot()->'incomes') i
  where i->>'id' = :'target'
), 'income snapshot lists the income before deletion');
select public.delete_income(:'target','1');
select is((select count(*) from public.incomes where id=:'target'), 0::bigint,
  'current revision deletes the owned income');
select is((
  select count(*) from public.financial_events
  where user_id=:'owner' and entity_id=:'target' and event_type='INCOME_DELETED'
), 1::bigint, 'successful deletion writes exactly one INCOME_DELETED event');
select is((
  select details from public.financial_events
  where entity_id=:'target' and event_type='INCOME_DELETED'
), jsonb_build_object(
  'amount', 123.45, 'received', false, 'scheduled_date', :'today'::date,
  'received_business_date', null::date, 'edit_revision', '1'
), 'deletion event reflects the confirmed revision and preserved fields');
select throws_ok(format('select public.delete_income(%L,%L)', :'target', '1'),
  'P0001', 'INCOME_NOT_FOUND', 'repeating deletion after commit is not a second success');
select is((
  select count(*) from public.financial_events
  where entity_id=:'target' and event_type='INCOME_DELETED'
), 1::bigint, 'repeated deletion does not duplicate audit');
select ok(not exists(
  select from jsonb_array_elements(public.get_income_snapshot()->'incomes') i
  where i->>'id' = :'target'
), 'income snapshot omits the deleted income');
select ok(not exists(
  select from jsonb_array_elements(public.get_finance_snapshot()->'incomes') i
  where i->>'id' = :'target'
), 'finance snapshot omits the deleted income');
select ok(not exists(
  select from jsonb_array_elements(public.get_finance_overview_snapshot()->'incomes') i
  where i->>'id' = :'target'
), 'finance overview omits the deleted income');
select ok(not exists(
  select from jsonb_array_elements(public.get_agenda_week_snapshot(:'monday')->'incomes') i
  where i->>'id' = :'target'
), 'agenda omits the deleted income');

-- ---------------------------------------------------------------------------
-- Stale revisions after amount or date edits keep the row and write no audit.
-- ---------------------------------------------------------------------------
select public.create_income('Importe obsoleto',null,null,50,:'today'::date) as amount_target \gset
select public.update_income(:'amount_target','Importe obsoleto',null,null,75,:'today'::date,false,null,'1');
select is((select edit_revision::text from public.incomes_decimal where id=:'amount_target'), '2',
  'amount edit advances revision');
select throws_ok(format('select public.delete_income(%L,%L,true)', :'amount_target', '1'),
  'P0001', 'INCOME_DELETE_CONFLICT', 'stale revision after an amount edit is rejected');
select ok((select amount=75 and edit_revision=2 from public.incomes where id=:'amount_target'),
  'amount conflict preserves the newer row');
select is((
  select count(*) from public.financial_events
  where entity_id=:'amount_target' and event_type='INCOME_DELETED'
), 0::bigint, 'amount conflict writes no deletion audit');
select public.delete_income(:'amount_target','2');
select is((
  select details->>'edit_revision' from public.financial_events
  where entity_id=:'amount_target' and event_type='INCOME_DELETED'
), '2', 'confirmed amount revision is the deleted audit version');

select public.create_income('Fecha obsoleta',null,null,60,:'today'::date) as date_target \gset
select public.update_income(:'date_target','Fecha obsoleta',null,null,60,:'today'::date+1,false,null,'1');
select is((select edit_revision::text from public.incomes_decimal where id=:'date_target'), '2',
  'date edit advances revision');
select throws_ok(format('select public.delete_income(%L,%L)', :'date_target', '1'),
  'P0001', 'INCOME_DELETE_CONFLICT', 'stale revision after a date edit is rejected');
select ok((select scheduled_date=:'today'::date+1 and edit_revision=2
  from public.incomes where id=:'date_target'), 'date conflict preserves the newer row');
select is((
  select count(*) from public.financial_events
  where entity_id=:'date_target' and event_type='INCOME_DELETED'
), 0::bigint, 'date conflict writes no deletion audit');
select public.delete_income(:'date_target','2',false);
select is((
  select details->>'edit_revision' from public.financial_events
  where entity_id=:'date_target' and event_type='INCOME_DELETED'
), '2', 'confirmed date revision is the deleted audit version');

-- ---------------------------------------------------------------------------
-- Receiving changes revision, preserves confirmation, and keeps Finance/Agenda
-- coherent once the received version is explicitly confirmed and deleted.
-- ---------------------------------------------------------------------------
select (public.get_finance_overview_snapshot()->'registered'->>'inflow')::numeric
  as base_inflow \gset
select public.create_income('Recepción obsoleta',null,null,99.99,:'today'::date) as receipt_target \gset
select is((public.get_finance_overview_snapshot()->'registered'->>'inflow')::numeric,
  :'base_inflow'::numeric, 'pending income does not change registered inflow');
select public.receive_income(:'receipt_target','99.99',gen_random_uuid());
select is((select state::text || ':' || edit_revision::text from public.incomes_decimal
  where id=:'receipt_target'), 'received:2', 'receiving advances revision');
select is((public.get_finance_overview_snapshot()->'registered'->>'inflow')::numeric,
  :'base_inflow'::numeric + 99.99, 'registered inflow includes the received income');
select ok(exists(
  select from jsonb_array_elements(public.get_agenda_week_snapshot(:'monday')->'incomes') i
  where i->>'id' = :'receipt_target'
), 'agenda lists the received income before deletion');
select throws_ok(format('select public.delete_income(%L,%L,true)', :'receipt_target', '1'),
  'P0001', 'INCOME_DELETE_CONFLICT', 'stale revision after receipt is rejected even with confirmation');
select ok((select state='received' and edit_revision=2 from public.incomes where id=:'receipt_target'),
  'receipt conflict preserves the received row');
select is((
  select count(*) from public.financial_events
  where entity_id=:'receipt_target' and event_type='INCOME_DELETED'
), 0::bigint, 'receipt conflict writes no deletion audit');
select throws_ok(format('select public.delete_income(%L,%L,false)', :'receipt_target', '2'),
  'P0001', 'RECEIVED_INCOME_REQUIRES_CONFIRMATION',
  'current received revision still requires explicit confirmation');
select is((
  select count(*) from public.financial_events
  where entity_id=:'receipt_target' and event_type='INCOME_DELETED'
), 0::bigint, 'missing received confirmation writes no deletion audit');
select public.delete_income(:'receipt_target','2',true);
select is((
  select (details->>'received') || ':' || (details->>'edit_revision') || ':' ||
    (details->>'received_business_date')
  from public.financial_events
  where entity_id=:'receipt_target' and event_type='INCOME_DELETED'
), 'true:2:' || :'today', 'received deletion audits the confirmed version and cash date');
select is((public.get_finance_overview_snapshot()->'registered'->>'inflow')::numeric,
  :'base_inflow'::numeric, 'registered inflow no longer includes the deleted income');
select ok(not exists(
  select from jsonb_array_elements(public.get_agenda_week_snapshot(:'monday')->'incomes') i
  where i->>'id' = :'receipt_target'
), 'agenda omits the deleted received income');
select ok(not exists(
  select from jsonb_array_elements(public.get_income_snapshot()->'incomes') i
  where i->>'id' = :'receipt_target'
), 'income snapshot omits the deleted received income');
select throws_ok(format('select public.delete_income(%L,%L,true)', :'receipt_target', '2'),
  'P0001', 'INCOME_NOT_FOUND', 'received deletion replay is not a second success');
select is((
  select count(*) from public.financial_events
  where entity_id=:'receipt_target' and event_type='INCOME_DELETED'
), 1::bigint, 'received deletion replay keeps one audit event');

-- ---------------------------------------------------------------------------
-- Closing a series changes its revision and blocks stale deletion of the root.
-- ---------------------------------------------------------------------------
select public.create_income('Cierre obsoleto',null,null,40,:'today'::date,true,'WEEKLY') as close_target \gset
select public.end_income_recurrence(:'close_target');
select is((select edit_revision::text from public.incomes_decimal where id=:'close_target'), '2',
  'series closure advances revision');
select throws_ok(format('select public.delete_income(%L,%L,true)', :'close_target', '1'),
  'P0001', 'INCOME_DELETE_CONFLICT', 'stale revision after series closure is rejected');
select ok((select not is_recurring and edit_revision=2 from public.incomes where id=:'close_target'),
  'closure conflict preserves the finalized root');
select is((
  select count(*) from public.financial_events
  where entity_id=:'close_target' and event_type='INCOME_DELETED'
), 0::bigint, 'closure conflict writes no deletion audit');
select public.delete_income(:'close_target','2');
select is((
  select details->>'edit_revision' from public.financial_events
  where entity_id=:'close_target' and event_type='INCOME_DELETED'
), '2', 'closed root deletion audits the post-close revision');

-- ---------------------------------------------------------------------------
-- Series roots still require ending the recurrence first.
-- ---------------------------------------------------------------------------
select public.create_income('Raíz activa',null,null,45,:'today'::date,true,'WEEKLY') as root_target \gset
select throws_ok(format('select public.delete_income(%L,%L,true)', :'root_target', '1'),
  'P0001', 'END_INCOME_RECURRENCE_FIRST', 'active root cannot be deleted directly');
select ok((select is_recurring and edit_revision=1 from public.incomes where id=:'root_target'),
  'root restriction preserves the active series');
select is((
  select count(*) from public.financial_events
  where entity_id=:'root_target' and event_type='INCOME_DELETED'
), 0::bigint, 'root restriction writes no deletion audit');

-- ---------------------------------------------------------------------------
-- Invalid, missing, and legacy signatures are rejected before any write.
-- ---------------------------------------------------------------------------
select public.create_income('Revisión inválida',null,null,70,:'today'::date) as invalid_target \gset
select throws_ok(format('select public.delete_income(%L,%L::text)', :'invalid_target', invalid),
  'P0001', 'INVALID_INCOME_DATA',
  'invalid revision is rejected: ' || coalesce(invalid, 'NULL'))
from (values (null), (''), ('0'), ('01'), ('-1'), ('1e2'), (' 1'), ('1 '),
  ('12345678901234567890')) bad(invalid);
select throws_ok(format('select public.delete_income(%L)', :'invalid_target'),
  '42883', null, 'missing expected revision cannot use a legacy call');
select throws_ok(format('select public.delete_income(%L,true)', :'invalid_target'),
  '42883', null, 'legacy boolean signature is no longer callable');
select ok(to_regprocedure('public.delete_income(uuid, boolean)') is null,
  'legacy delete_income signature was removed');
select ok((select edit_revision=1 from public.incomes where id=:'invalid_target'),
  'invalid revision attempts leave the row unchanged');
select is((
  select count(*) from public.financial_events
  where entity_id=:'invalid_target' and event_type='INCOME_DELETED'
), 0::bigint, 'invalid revision attempts write no deletion audit');

-- ---------------------------------------------------------------------------
-- Another owner cannot delete or distinguish a missing row from a stale one.
-- ---------------------------------------------------------------------------
select public.create_income('Propiedad protegida',null,null,80,:'today'::date) as owned_target \gset
select set_config('request.jwt.claims', json_build_object(
  'sub', :'other', 'session_id', :'other_session', 'role', 'authenticated')::text, true);
select throws_ok(format('select public.delete_income(%L,%L)', :'owned_target', '1'),
  'P0001', 'INCOME_NOT_FOUND', 'another owner cannot delete the current revision');
select throws_ok(format('select public.delete_income(%L,%L)', :'owned_target', '999'),
  'P0001', 'INCOME_NOT_FOUND', 'another owner cannot probe revisions through conflict errors');
reset role;
select ok((select edit_revision=1 from public.incomes where id=:'owned_target'),
  'foreign deletion attempts leave the row unchanged');
select is((
  select count(*) from public.financial_events
  where entity_id=:'owned_target' and event_type='INCOME_DELETED'
), 0::bigint, 'foreign deletion attempts write no deletion audit');
select set_config('request.jwt.claims', json_build_object(
  'sub', :'owner', 'session_id', :'owner_session', 'role', 'authenticated')::text, true);
set local role authenticated;
select public.delete_income(:'owned_target','1');
select ok((select user_id=:'owner' from public.financial_events
  where entity_id=:'owned_target' and event_type='INCOME_DELETED'),
  'owner deletion records the event for the owner');

select public.create_income('Rollback de auditoría',null,null,90,:'today'::date) as rollback_target \gset
reset role;
create function pg_temp.fail_income_delete() returns trigger language plpgsql as $$
begin
  raise exception 'TEST_DELETE_FAILED';
end;
$$;
create trigger test_income_delete_failure before delete on public.incomes
for each row when (old.id = :'rollback_target'::uuid)
execute function pg_temp.fail_income_delete();
set local role authenticated;
select throws_ok(format('select public.delete_income(%L,%L)', :'rollback_target', '1'),
  'P0001', 'TEST_DELETE_FAILED', 'failure on row deletion rolls back the audit event');
select ok((select edit_revision=1 from public.incomes where id=:'rollback_target'),
  'failed deletion preserves the row and its revision');
select is((select count(*) from public.financial_events
  where entity_id=:'rollback_target' and event_type='INCOME_DELETED'),
  0::bigint, 'failed deletion leaves no INCOME_DELETED event');
reset role;
drop trigger test_income_delete_failure on public.incomes;

select * from finish();
rollback;

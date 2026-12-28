begin;
select no_plan();

select gen_random_uuid() as owner, gen_random_uuid() as session \gset
insert into auth.users (id, email, raw_user_meta_data)
values (:'owner', :'owner' || '@credit-edit.test',
  '{"legal":{"adult":true,"accepted":true,"authorized":true,"terms":"1","privacy":"1"}}');
insert into auth.sessions (id, user_id) values (:'session', :'owner');
set local role authenticated;
select set_config('request.jwt.claims', json_build_object(
  'role','authenticated','sub',:'owner','session_id',:'session')::text, true);
select public.create_category('Edición de crédito', 'CREDIT') as category \gset

create temp table edited_credits as
select *, public.create_credit('Original', null, null, null, principal, rate,
  rate_type, 2, public.current_business_date()-2, public.current_business_date()-1,
  p_mode => mode, p_known_installment_amount => known_amount) as id
from (values ('KNOWN'::public.credit_mode, null::numeric, null::numeric,
              null::public.rate_type, 50.49::numeric),
             ('CALCULATED', 100, 0, 'PERIODIC', null))
  as terms(mode, principal, rate, rate_type, known_amount);

select public.refresh_my_financial_state();
create temp table original_schedule as
select i.* from public.installments i join edited_credits c on c.id = i.credit_id;
reset role;
insert into public.notifications (user_id, installment_id, notification_type, title, message)
select user_id, id, 'OVERDUE_2_DAYS', 'Aviso de prueba', 'Cuota vencida'
from original_schedule where installment_number = 1
on conflict do nothing;
set local role authenticated;
create temp table original_notices as
select n.id, n.installment_id from public.notifications n
join original_schedule i on i.id = n.installment_id;
select ok(exists(select from original_notices), 'fixture has installment notifications');

select public.update_credit(id, 'Nuevo', 'Acreedor', 'Descripción', :'category',
  principal, rate, rate_type, 2, public.current_business_date()-2,
  public.current_business_date()-1, mode, known_amount, '1') from edited_credits;
select set_eq('select i.* from public.installments i join edited_credits c on c.id=i.credit_id',
  'select * from original_schedule', 'metadata edits preserve entire schedule in both modes');
select ok(title = 'Nuevo' and creditor_name = 'Acreedor' and description = 'Descripción'
  and category_id = :'category'::uuid, mode || ': all metadata saved')
from public.credits where id in (select id from edited_credits);

select public.update_credit(id, 'Nuevo', 'Acreedor', 'Descripción', :'category',
  principal, rate, rate_type, 2, public.current_business_date()-2,
  public.current_business_date()-1, mode, known_amount, '2') from edited_credits;
select set_eq('select i.* from public.installments i join edited_credits c on c.id=i.credit_id',
  'select * from original_schedule', 'repeated edits preserve entire schedule');
select is_empty('select * from original_notices o where not exists (
  select from public.notifications n where n.id=o.id and n.installment_id=o.installment_id)',
  'notification IDs and installment references survive both edits');
select is((select count(*) from public.financial_events e join edited_credits c
  on e.entity_id=c.id where e.event_type='CREDIT_UPDATED'), 2::bigint,
  'repeated no-op edits do not record redundant events');

select public.update_credit(id, 'Nuevo', 'Acreedor', 'Descripción', :'category',
  principal, rate, rate_type, 2, public.current_business_date()-3,
  public.current_business_date()-1, mode, known_amount, '2') from edited_credits;
select set_eq('select i.* from public.installments i join edited_credits c on c.id=i.credit_id',
  'select * from original_schedule', 'changing only the start date preserves the schedule anchor');
select is((select count(*) from public.financial_events e join edited_credits c on e.entity_id=c.id
  where e.event_type='CREDIT_UPDATED'
    and e.details->>'previous_start_date'=(public.current_business_date()-2)::text
    and e.details->>'start_date'=(public.current_business_date()-3)::text), 2::bigint,
  'start-date edits retain previous and new dates in audit events');

select public.update_credit(id, 'Nuevo', 'Acreedor', 'Descripción', :'category',
  principal, rate, rate_type, 3, public.current_business_date()-2,
  public.current_business_date()-1, mode, 65.25, '3') from edited_credits where mode='KNOWN';
select public.update_credit(id, 'Nuevo', 'Acreedor', 'Descripción', :'category',
  principal, 10, rate_type, 2, public.current_business_date()-2,
  public.current_business_date(), mode, known_amount, '3') from edited_credits where mode='CALCULATED';
select is_empty('select i.id from public.installments i join original_schedule o on o.id=i.id',
  'contract changes rebuild installments in both modes');
select results_eq(
  $$select count(*), min(total_amount) from public.installments i
    join edited_credits c on c.id=i.credit_id where c.mode='KNOWN'$$,
  $$values (3::bigint, 65.25::numeric)$$, 'new known term and amount are applied');
select ok((select sum(total_amount)>100 and min(due_date)=public.current_business_date()
  from public.installments i join edited_credits c on c.id=i.credit_id where c.mode='CALCULATED'),
  'new calculated rate and first due date are applied');

select * from finish();
rollback;

begin;
select no_plan();

create or replace function public.current_business_date()
returns date language sql stable as $$ select date '2028-06-02' $$;

select gen_random_uuid() as owner, gen_random_uuid() as session \gset
insert into auth.users (id, email, raw_user_meta_data)
values (:'owner', :'owner' || '@credit-dates.test',
  '{"legal":{"adult":true,"accepted":true,"authorized":true,"terms":"1","privacy":"1"}}');
insert into auth.sessions (id, user_id) values (:'session', :'owner');
set local role authenticated;
select set_config('request.jwt.claims', json_build_object(
  'role','authenticated','sub',:'owner','session_id',:'session')::text, true);

create temp table terms as
select *, gen_random_uuid() as request_id
from (values ('CALCULATED', '36000', '0', 'PERIODIC', null),
             ('KNOWN', null, null, null, '100.00'))
  as modes(mode, principal, rate, rate_type, amount);

select throws_ok(format(
  'select * from public.preview_credit_plan(%L,%L,%L,2,%L,%L,%L)',
  principal, rate, rate_type, first_due, mode, amount),
  'P0001', 'INVALID_DUE_DATE', mode || ': invalid preview starting ' || first_due)
from terms cross join (values ('9999-12-31'), ('10000-01-01'), ('0001-12-31 BC'),
  ('5874897-12-31')) as dates(first_due);

select throws_ok(format(
  'select public.create_credit(%L,null,null,null,%L,%L,%L,2,%L,%L,1,%L,%L,%L,%L)',
  mode, principal, rate, rate_type, '2028-01-01', '9999-12-31', '2028-01-02',
  request_id, mode, amount),
  'P0001', 'INVALID_DUE_DATE', mode || ': creation rejects a valid first date with overflow')
from terms;

reset role;
select is(array[
  (select count(*) from public.credits where user_id = :'owner'),
  (select count(*) from public.installments where user_id = :'owner'),
  (select count(*) from public.payments where user_id = :'owner'),
  (select count(*) from public.financial_events where user_id = :'owner'),
  (select count(*) from public.financial_requests where user_id = :'owner')
], array[0,0,0,0,0]::bigint[], 'failed creation leaves no financial writes');
set local role authenticated;

create temp table plans as
select *, public.create_credit(mode || ' ' || first_due, null,null,null,
  principal::numeric, rate::numeric, rate_type::public.rate_type, installment_count,
  date '2026-01-01', first_due, p_mode => mode::public.credit_mode,
  p_known_installment_amount => amount::numeric) as credit_id
from terms cross join (values
  (date '2028-01-31', 3, date '2028-03-31'),
  (date '9970-01-31', 360, date '9999-12-31')
) as cases(first_due, installment_count, last_due);

select ok(i.count = p.installment_count and i.first_due = p.first_due
  and i.last_due = p.last_due and i.total = preview.total::numeric,
  p.mode || ': preview and persisted schedule agree for ' || p.installment_count || ' installments')
from plans p
cross join lateral (
  select count(*), min(due_date) as first_due, max(due_date) as last_due, sum(total_amount) as total
  from public.installments where credit_id = p.credit_id
) i
cross join lateral public.preview_credit_plan(p.principal, p.rate, p.rate_type::public.rate_type,
  p.installment_count, p.first_due, p.mode::public.credit_mode, p.amount) preview;

create temp table original_installments as
select i.* from public.installments i join plans p on p.credit_id = i.credit_id;

select throws_ok(format(
  'select public.update_credit(%L,%L,null,null,null,%L,%L,%L,2,%L,%L,%L,%L,%L)',
  credit_id, 'Changed', principal, rate, rate_type, '2026-01-01', '9999-12-31', mode, amount,'1'),
  'P0001', 'INVALID_DUE_DATE', mode || ': update rejects overflow')
from plans where installment_count = 360;

select set_eq(
  'select i.* from public.installments i join plans p on p.credit_id = i.credit_id',
  'select * from original_installments',
  'failed updates preserve the original installments');
select is((select count(*) from public.credits where title = 'Changed'), 0::bigint,
  'failed updates preserve credit metadata');

select * from finish();
rollback;

begin;
select no_plan();

select gen_random_uuid() as owner, gen_random_uuid() as session \gset
insert into auth.users (id, email, raw_user_meta_data)
values (:'owner', :'owner' || '@credit-quote.test',
  '{"legal":{"adult":true,"accepted":true,"authorized":true,"terms":"1","privacy":"1"}}');
insert into auth.sessions (id, user_id) values (:'session', :'owner');
set local role authenticated;
select set_config('request.jwt.claims', json_build_object(
  'role','authenticated','sub',:'owner','session_id',:'session')::text, true);

select public.create_credit('Crédito contractual grande', null, null, null,
  900000000000, 10, 'PERIODIC', 2,
  public.current_business_date() - 60, public.current_business_date() - 30,
  0, null, gen_random_uuid(), 'CALCULATED', null) as credit_id \gset

select ok(bool_and(principal_amount between 0 and 999999999999.99
    and interest_amount between 0 and 999999999999.99
    and total_amount between 0 and 999999999999.99),
  'every persisted calculated installment and principal fits the individual limit')
from public.installments where credit_id = :'credit_id';

select ok((select sum(total_amount) > 999999999999.99
  from public.installments where credit_id = :'credit_id'),
  'valid calculated plan can have a contractual sum above the individual limit');

select is(
  (select contractual_remaining::numeric from public.get_credit_settlement_quote(:'credit_id')),
  (select sum(total_amount) from public.installments where credit_id = :'credit_id'),
  'settlement quote returns the exact contractual aggregate sum');

select ok((select contractual_remaining ~ '^\d+(?:\.\d{1,2})?$'
  from public.get_credit_settlement_quote(:'credit_id')),
  'settlement quote preserves canonical decimal text');

select contractual_remaining as contractual, principal_remaining as principal
from public.get_credit_settlement_quote(:'credit_id') \gset

select throws_ok(format(
  'select public.settle_credit(%L, gen_random_uuid(), 1000000000000.00, %L, %L)',
  :'credit_id', :'principal', :'contractual'),
  'P0001', 'INVALID_AMOUNT',
  'settlement still rejects an individual payment above the stored amount limit');

select public.settle_credit(:'credit_id', gen_random_uuid(), 500000000000,
  :'principal', :'contractual') as payment_id \gset
select is((select state::text from public.credits where id = :'credit_id'),
  'liquidated', 'settlement with a valid individual payment closes the credit');
select is((select settlement_total from public.credits where id = :'credit_id'),
  500000000000::numeric, 'settlement stores the observed individual payment');
select is((select amount from public.payments where id = :'payment_id'),
  500000000000::numeric, 'settlement payment keeps the individual amount');
select is((select contractual_remaining from public.get_credit_settlement_quote(:'credit_id')),
  '0', 'closed credit has no pending contractual aggregate');

select public.create_credit('Crédito conocido', null, null, null, null, null, null,
  2, public.current_business_date() - 60, public.current_business_date() - 30,
  0, null, gen_random_uuid(), 'KNOWN', 1000000000.25) as known_id \gset
select results_eq(
  format('select * from public.get_credit_settlement_quote(%L)', :'known_id'),
  $$values (null::text, '2000000000.50'::text)$$,
  'known credit quote keeps unknown principal and exact contractual aggregate');

select * from finish();
rollback;

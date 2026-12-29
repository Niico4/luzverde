begin;
select no_plan();

create or replace function public.current_business_date()
returns date language sql stable as $$ select date '2028-06-02' $$;

select gen_random_uuid() as owner, gen_random_uuid() as other,
  gen_random_uuid() as owner_session, gen_random_uuid() as other_session,
  gen_random_uuid() as request_id, gen_random_uuid() as payment_key,
  gen_random_uuid() as settlement_key \gset
insert into auth.users (id, email, raw_user_meta_data) values
  (:'owner', :'owner' || '@known-credit.test', '{"legal":{"adult":true,"accepted":true,"authorized":true,"terms":"1","privacy":"1"}}'),
  (:'other', :'other' || '@known-credit.test', '{"legal":{"adult":true,"accepted":true,"authorized":true,"terms":"1","privacy":"1"}}');
insert into auth.sessions (id, user_id) values
  (:'owner_session', :'owner'), (:'other_session', :'other');
set local role authenticated;
select set_config('request.jwt.claims', json_build_object(
  'role','authenticated','sub',:'owner','session_id',:'owner_session')::text, true);

select results_eq(
  $$select * from public.preview_credit_plan(null,null,null,24,'2028-01-31','KNOWN','185000.00')$$,
  $$values ('185000.00'::text,'4440000.00'::text,null::text)$$,
  'known preview has contractual totals and unknown interest');
select public.create_credit('Equipo',null,null,null,null,null,null,24,
  '2028-01-01','2028-01-31',4,'2028-04-30',:'request_id','KNOWN',185000) as credit \gset
select is(public.create_credit('Equipo',null,null,null,null,null,null,24,
  '2028-01-01','2028-01-31',4,'2028-04-30',:'request_id','KNOWN',185000), :'credit'::uuid,
  'repeating known credit creation returns the same credit');
select throws_ok(format(
  $$select public.create_credit('Equipo',null,null,null,null,null,null,24,
    '2028-01-01','2028-01-31',4,'2028-04-30',%L,'KNOWN',185001)$$, :'request_id'),
  'P0001','IDEMPOTENCY_KEY_REUSED','known installment amount participates in idempotency');
select ok((select mode='KNOWN' and known_installment_amount='185000.00'
  and principal_amount is null and rate_type is null and interest_rate is null
  and amortization_type is null from public.credits_decimal where id=:'credit'),
  'credit read model retains unknown terms as null');
select is((select sum(total_amount) from public.installments where credit_id=:'credit'),
  4440000.00::numeric, 'persisted total agrees with preview');
select is((select array_agg(due_date order by installment_number) from public.installments
  where credit_id=:'credit' and installment_number <= 4),
  array['2028-01-31','2028-02-29','2028-03-31','2028-04-30']::date[],
  'monthly anchor survives leap February without drift');
select is((select count(*) from public.installments where credit_id=:'credit'
  and principal_amount is null and interest_amount is null and remaining_balance is null),
  24::bigint, 'no installment invents a capital breakdown');
select is((select sum(p.amount) from public.payments p join public.installments i on i.id=p.installment_id
  where i.credit_id=:'credit'), 740000.00::numeric, 'four reconstructed contractual payments');
select is((select count(*) from public.installments where credit_id=:'credit' and state='pending'),
  20::bigint, 'twenty unpaid installments');
select results_eq(format('select * from public.get_credit_settlement_quote(%L)', :'credit'),
  $$values (null::text,'3700000.00'::text)$$,'pending contractual balance, no principal estimate');
select throws_ok(format(
  $$select public.update_credit(%L,'Otro',null,null,null,null,null,null,24,
    '2028-01-01','2028-01-31','KNOWN',185001,'1')$$, :'credit'),
  'P0001','CREDIT_HAS_PAYMENTS','cannot rewrite reconstructed payments');
select throws_ok(format('select public.delete_credit(%L,%L)', :'credit','1'),
  'P0001','CREDIT_HAS_PAYMENTS','cannot delete a credit with reconstructed payments');

select public.refresh_my_financial_state();
select is((select sum(total_amount) from public.installments where credit_id=:'credit' and state='overdue'),
  185000.00::numeric, 'maintenance marks only the unpaid past-due installment');
select ok(exists(select from public.notifications n join public.installments i on i.id=n.installment_id
  where i.credit_id=:'credit'), 'maintenance generates a normal notification for known installments');
select is((select sum((i->>'total_amount')::numeric)
  from jsonb_array_elements(public.get_finance_overview_snapshot()->'installments') i
  where i->>'credit_id'=:'credit'),3700000.00::numeric,'overview retains open cash flows');
select ok((public.get_agenda_week_snapshot('2028-05-29')->'installments') @>
  jsonb_build_array(jsonb_build_object('credit_id',:'credit','total_amount','185000.00')),
  'agenda reads known credit installments');
select id as fifth from public.installments where credit_id=:'credit' and installment_number=5 \gset
select id as sixth from public.installments where credit_id=:'credit' and installment_number=6 \gset
select throws_ok(format('select public.pay_installment(%L,gen_random_uuid())', :'sixth'),
  'P0001','CHRONOLOGICAL_PAYMENT_REQUIRED','known credit enforces chronological payment');
select public.pay_installment(:'fifth',:'payment_key') as payment \gset
select is(public.pay_installment(:'fifth',:'payment_key'),:'payment'::uuid,'known payment is idempotent');
select is((select amount from public.payments where id=:'payment'),185000.00::numeric,'posts exact installment');
select throws_ok(format('select public.settle_credit(%L,gen_random_uuid(),3000000,%L,%L)', :'credit','0','3515000.00'),
  'P0001','SETTLEMENT_QUOTE_CHANGED','zero is not a substitute for unknown principal');
select throws_ok(format('select public.settle_credit(%L,gen_random_uuid(),3000000,null,%L)', :'credit','3700000.00'),
  'P0001','SETTLEMENT_QUOTE_CHANGED','known settlement rejects stale contractual balances');
select public.settle_credit(:'credit',:'settlement_key',3300000.49,null,'3515000.00') as settlement \gset
select is(public.settle_credit(:'credit',:'settlement_key',3300000.49,null,'3515000.00'),
  :'settlement'::uuid,'known settlement is idempotent');
select is((select settlement_total from public.credits where id=:'credit'),
  3300000.49::numeric,'records the observed amount, not the contract amount');
select is((select state::text from public.credits where id=:'credit'),'liquidated','known credit closes by settlement');
select is((select count(*) from public.installments where credit_id=:'credit' and state='settled'
  and paid_at is null),19::bigint,'no individual payments invented by settlement');
select is((select sum(p.amount) from public.payments p join public.installments i on i.id=p.installment_id
  where i.credit_id=:'credit'),925000.00::numeric,'settlement preserves past payments');
select results_eq(format('select * from public.get_credit_settlement_quote(%L)', :'credit'),
  $$values (null::text,'0'::text)$$,'capital remains unknown after closure');

select public.create_credit('Edición',null,null,null,null,null,null,2,
  '2028-06-01','2028-06-30',0,null,gen_random_uuid(),'KNOWN',1.25) as editable \gset
select is((select state::text from public.credits where id=:'editable'),'active','new known credit is active');
select throws_ok(format(
  $$select public.update_credit(%L,'Otro',null,null,null,10,0,'EA',2,'2028-06-01','2028-06-30','CALCULATED',null,'1')$$, :'editable'),
  'P0001','CREDIT_MODE_IMMUTABLE','editing cannot switch the mode');
select public.update_credit(:'editable','Modificado',null,null,null,null,null,null,1,
  '2028-06-01','2028-06-30','KNOWN',2.49,'1');
select is((select sum(total_amount) from public.installments where credit_id=:'editable'),
  2.49::numeric,'editing before payments rebuilds exact known installments');
select id as only_installment from public.installments where credit_id=:'editable' \gset
select public.pay_installment(:'only_installment',gen_random_uuid());
select is((select state::text from public.credits where id=:'editable'),'completed','last payment completes known credit');
select public.create_credit('Eliminar',null,null,null,null,null,null,1,
  '2028-06-01','2028-06-30',0,null,gen_random_uuid(),'KNOWN',0.01) as deletable \gset
select public.delete_credit(:'deletable','1');
select is((select count(*) from public.installments where credit_id=:'deletable'),0::bigint,
  'unpaid known credit can be removed with its schedule');

select throws_ok($$select public.preview_credit_plan(null,null,null,2,'2028-06-30','KNOWN','0.001')$$,
  'P0001','INVALID_KNOWN_CREDIT_AMOUNT','rejects fractional cents');
select throws_ok($$select public.preview_credit_plan(null,null,null,2,'2028-06-30','KNOWN','999999999999.99')$$,
  'P0001','INVALID_KNOWN_CREDIT_AMOUNT','rejects overflow of the whole plan');
select throws_ok($$select public.preview_credit_plan(null,null,null,361,'2028-06-30','KNOWN','1')$$,
  'P0001','INVALID_INSTALLMENT_COUNT','enforces term limit');
select throws_ok($$select public.preview_credit_plan('10','0','EA',2,'2028-06-30','KNOWN','5')$$,
  'P0001','INVALID_CREDIT_MODE_TERMS','rejects mixed terms');
select results_eq(
  $$select * from public.preview_credit_plan(null,null,null,360,'2028-06-30','KNOWN','0.01')$$,
  $$values ('0.01'::text,'3.60'::text,null::text)$$,'supports tiny amounts and maximum term');

select set_config('request.jwt.claims', json_build_object(
  'role','authenticated','sub',:'other','session_id',:'other_session')::text, true);
select is((select count(*) from public.credits_decimal where id=:'credit'),0::bigint,'RLS isolates known credits');
select is((select count(*) from public.installments_decimal where credit_id=:'credit'),0::bigint,'RLS isolates known installments');
select throws_ok(format('select public.pay_installment(%L,gen_random_uuid())', :'sixth'),
  'P0001','INSTALLMENT_NOT_FOUND','another user cannot pay a known credit');

select * from finish();
rollback;

begin;
select no_plan();

-- Oracle: Python Decimal (70 digits), discounted-cash-flow factor sum;
-- then apply half-up cents to each month's interest and to the level payment.
select results_eq(
  $$select principal_amount, interest_amount, total_amount, remaining_balance
    from public.build_amortization_plan(1000000, 24, 'EA', 12, '2026-01-31')$$,
  $$values
    (75364.93,18087.58,93452.51,924635.07),(76728.10,16724.41,93452.51,847906.97),
    (78115.92,15336.59,93452.51,769791.05),(79528.85,13923.66,93452.51,690262.20),
    (80967.34,12485.17,93452.51,609294.86),(82431.84,11020.67,93452.51,526863.02),
    (83922.83,9529.68,93452.51,442940.19),(85440.79,8011.72,93452.51,357499.40),
    (86986.21,6466.30,93452.51,270513.19),(88559.58,4892.93,93452.51,181953.61),
    (90161.41,3291.10,93452.51,91792.20),(91792.20,1660.30,93452.50,0.00)$$,
  'complete EA schedule matches the independent oracle to the cent'
);
select results_eq(
  $$select due_date, total_amount, remaining_balance
    from public.build_amortization_plan(1000, 0, 'PERIODIC', 3, '2028-01-31')$$,
  $$values (date '2028-01-31',333.33,666.67),(date '2028-02-29',333.33,333.34),
    (date '2028-03-31',333.34,0.00)$$,
  'zero rate splits 100000 cents into 33333, 33333 and 33334'
);
select results_eq(
  $$select principal_amount, interest_amount, total_amount, remaining_balance
    from public.build_amortization_plan(2500000, 1.8, 'PERIODIC', 24, '2026-02-01')
    where installment_number in (1,24)$$,
  $$values (84202.09,45000.00,129202.09,2415797.91),(126917.51,2284.52,129202.03,0.00)$$,
  'periodic interest and first/last balances match the oracle'
);
select results_eq(
  $$select total_amount, remaining_balance from public.build_amortization_plan(
    999999999999.99, 0.000001, 'EA', 360, '2028-01-31') where installment_number in (1,360)$$,
  $$values (2777778195.60,997222222637.72),(2777778196.24,0.00)$$,
  'minimum positive rate at maximum principal preserves cents'
);
select throws_ok(
  $$select * from public.build_amortization_plan(.06, 0, 'PERIODIC', 4, '2026-01-31')$$,
  'P0001','INVALID_AMORTIZATION_PLAN','no zero final installment'
);
select throws_ok(
  $$select * from public.build_amortization_plan(1000, .0000001, 'EA', 1, '2026-01-31')$$,
  'P0001','INVALID_RATE','no rounding a noncanonical rate into the stored credit'
);
select throws_ok(
  $$select * from public.build_amortization_plan(1000, 0, 'EA', 0, '2026-01-31')$$,
  'P0001','INVALID_INSTALLMENT_COUNT','zero installments are rejected'
);
select throws_ok(
  $$select * from public.build_amortization_plan(1000, 0, 'EA', 361, '2026-01-31')$$,
  'P0001','INVALID_INSTALLMENT_COUNT','361 installments are rejected'
);
select ok(not public.valid_money('NaN') and not public.valid_money('Infinity')
  and not public.valid_money(.005) and public.valid_money(.01), 'raw decimals are finite cents');
select is(public.next_occurrence(date '2028-02-15', 'SEMIMONTHLY'), date '2028-02-29',
  'leap-year quincena');
select is(public.next_occurrence(date '2028-02-29', 'SEMIMONTHLY'), date '2028-03-15',
  'start the following month on the 15th');

select gen_random_uuid() as owner, gen_random_uuid() as stranger, gen_random_uuid() as account_key,
  gen_random_uuid() as pay_key, gen_random_uuid() as due_key, gen_random_uuid() as income_key \gset
insert into auth.users (id,email,raw_user_meta_data) values
  (:'owner', :'owner' || '@pgtap.example', '{"legal":{"adult":true,"accepted":true,"authorized":true,"terms":"1","privacy":"1"}}'), (:'stranger', :'stranger' || '@pgtap.example', '{"legal":{"adult":true,"accepted":true,"authorized":true,"terms":"1","privacy":"1"}}');
insert into auth.sessions (id,user_id) values (gen_random_uuid(),:'owner') returning id as owner_session \gset
insert into auth.sessions (id,user_id) values (gen_random_uuid(),:'stranger') returning id as stranger_session \gset
set local role authenticated;
select set_config('request.jwt.claims',json_build_object('sub',:'owner','session_id',:'owner_session','role','authenticated')::text,true);

select public.create_simple_account('Cobro', null, null, null, 'ACCOUNT_RECEIVABLE',100,
  public.current_business_date() + 10, 20, public.current_business_date() - 1, :'account_key') as account \gset
select is(public.create_simple_account(' Cobro ', '', '', null, 'ACCOUNT_RECEIVABLE',100.00,
  public.current_business_date() + 10, 20.00, public.current_business_date() - 1, :'account_key'),
  :'account'::uuid,'canonical equivalent creation returns the same record');
select throws_ok(format(
  $$select public.create_simple_account('Cobro', null, null, null, 'ACCOUNT_RECEIVABLE',101,
    public.current_business_date() + 10, 20, public.current_business_date() - 1, %L)$$, :'account_key'),
  'P0001', 'IDEMPOTENCY_KEY_REUSED', 'creation rejects changed amount under the same key');
select throws_ok(format('select public.pay_simple_account(%L,.005,gen_random_uuid())', :'account'),
  'P0001','INVALID_PAYMENT_AMOUNT','fractional cent cannot change cash without reducing debt');
select throws_ok(format('select public.pay_simple_account(%L,%L,gen_random_uuid())', :'account','NaN'),
  'P0001','INVALID_PAYMENT_AMOUNT','numeric NaN cannot enter the ledger');
select public.pay_simple_account(:'account',30.25,:'pay_key') as payment \gset
select throws_ok(format('select public.pay_simple_account(%L,30.26,%L)', :'account', :'pay_key'),
  'P0001','IDEMPOTENCY_KEY_REUSED','changed amount under same payment key is rejected');
select is((select remaining_balance from public.simple_accounts where id = :'account'),49.75::numeric,
  '100 minus historical 20 minus current 30.25 is 49.75');
select is((select sum(amount) from public.payments where simple_account_id = :'account'),50.25::numeric,
  'cash movements plus account balance equal principal exactly');
select is((select business_date from public.payments where simple_account_id = :'account' and id <> :'payment'),
  public.current_business_date() - 1,'historical cash date is preserved');
select ok((select recorded_at > paid_at from public.payments
  where simple_account_id = :'account' and id <> :'payment'), 'historical registration time is independent');
select public.reschedule_simple_account(:'account',public.current_business_date()+5,'Acuerdo','1',:'due_key');
select throws_ok(format(
  'select public.reschedule_simple_account(%L,public.current_business_date()+6,%L,%L,%L)',
  :'account', 'Acuerdo', '1', :'due_key'), 'P0001','IDEMPOTENCY_KEY_REUSED','changed due date is not a replay');
select is((select initial_due_date from public.simple_accounts where id = :'account'),
  public.current_business_date()+10, 'rescheduling earlier than original preserves original due date');

select public.create_simple_account('Editable', null, null, null, 'ACCOUNT_PAYABLE', 10,
  public.current_business_date()+10, 0, null, gen_random_uuid()) as editable \gset
select public.update_simple_account(:'editable','Antes',null,null,null,'ACCOUNT_RECEIVABLE',12,
  public.current_business_date()+10,'1');
select ok((select type='ACCOUNT_RECEIVABLE' and initial_amount=12 and remaining_balance=12
  from public.simple_accounts where id=:'editable'), 'ordinary edit can change type and amount');
select public.reschedule_simple_account(:'editable',public.current_business_date()+20,'Acuerdo','2',gen_random_uuid()) as editable_history \gset
select throws_ok(format(
  $$select public.update_simple_account(%L,'Editada',null,null,null,'ACCOUNT_RECEIVABLE',11,
    public.current_business_date()+20,'3')$$, :'editable'),
  'P0001','RESCHEDULED_ACCOUNT_TERMS_IMMUTABLE','cannot change amount after rescheduling');
select throws_ok(format(
  $$select public.update_simple_account(%L,'Editada',null,null,null,'ACCOUNT_PAYABLE',12,
    public.current_business_date()+20,'3')$$, :'editable'),
  'P0001','RESCHEDULED_ACCOUNT_TERMS_IMMUTABLE','cannot change type after rescheduling');
select public.create_category('Metadatos de cuenta', 'SIMPLE_ACCOUNT') as edit_category \gset
select lives_ok(format(
  $$select public.update_simple_account(%L,'Editada','Descripción','Contraparte',%L,'ACCOUNT_RECEIVABLE',12,
    public.current_business_date()+20,'3')$$, :'editable', :'edit_category'), 'metadata edit after reschedule works');
select ok((select title='Editada' and description='Descripción' and counterparty_name='Contraparte'
  and category_id=:'edit_category'::uuid
  and type='ACCOUNT_RECEIVABLE' and initial_amount=12 and remaining_balance=12 and state='rescheduled'
  and initial_due_date=public.current_business_date()+10 and due_date=public.current_business_date()+20
  from public.simple_accounts where id=:'editable'), 'metadata edit preserves financial conditions and dates');
select ok((select reason='Acuerdo' and previous_due_date=public.current_business_date()+10
  and new_due_date=public.current_business_date()+20 from public.rescheduling_records
  where id=:'editable_history'), 'the original reschedule record survives the edit');
select throws_ok(format(
  $$select public.update_simple_account(%L,'Editada',null,null,null,'ACCOUNT_RECEIVABLE',12,
    public.current_business_date()+10,'4')$$, :'editable'),
  'P0001','USE_RESCHEDULE_FOR_DUE_DATE_CHANGE','ordinary edit cannot restore initial due date');

select public.create_income('Ingreso tardío',null,null,20,public.current_business_date()-5,
  false,null,false,:'income_key') as income \gset
select public.receive_income(:'income', '20.00', gen_random_uuid());
select public.update_income(:'income','Editado',null,null,20, public.current_business_date()+5,
  false,null,'2',true);
select is((select received_business_date from public.incomes where id = :'income'),
  public.current_business_date(), 'edit never substitutes scheduled date for actual cash date');
select throws_ok(
  $$select public.create_income('Inválido',null,null,'NaN',public.current_business_date(),
    false,null,false,gen_random_uuid())$$,
  'P0001','INVALID_AMOUNT','NaN cannot enter received or pending income');

select public.create_income('Mensual',null,null,100,'2028-01-31',true,'MONTHLY',false,
  gen_random_uuid()) as monthly \gset
select public.update_income(:'monthly','Raíz editada',null,null,100,'2028-07-20',true,'MONTHLY','1',false);
reset role;
select public.generate_recurring_incomes('2028-02-29',0,:'owner');
select is((select generated_through from public.incomes where id = :'monthly'),
  date '2028-02-29', 'moving the root before the first generation does not advance the cursor');
set local role authenticated;
select id as february from public.incomes where parent_recurring_id = :'monthly' \gset
select public.update_income(:'february','Fecha editada',null,null,100,'2028-07-20',true,'MONTHLY','1',false);
reset role;
select public.generate_recurring_incomes('2028-03-31',0,:'owner');
select is((select array[root.recurrence_anchor, child.generated_period, child.scheduled_date]
  from public.incomes root join public.incomes child on child.parent_recurring_id=root.id
  where root.id=:'monthly' and child.id=:'february'),
  array[date '2028-01-31',date '2028-02-29',date '2028-07-20'],
  'rescheduled occurrence keeps its ID, contractual period and original series anchor');
select is((select array_agg(generated_period order by generated_period) from public.incomes
  where parent_recurring_id = :'monthly'), array[date '2028-02-29',date '2028-03-31'],
  'February and later edits do not shift the March anchor');

set local role authenticated;
select public.create_income('Serie recibida',null,null,100,public.current_business_date()-7,true,'WEEKLY',
  true,gen_random_uuid()) as weekly \gset
reset role;
select public.generate_recurring_incomes(public.current_business_date(),14,:'owner');
set local role authenticated;
select id as child from public.incomes where parent_recurring_id = :'weekly'
  and scheduled_date = public.current_business_date() \gset
select public.receive_income(:'child', (select amount::text from public.incomes where id=:'child'), gen_random_uuid());
select throws_ok(format('select public.delete_income(%L,%L,true)', :'weekly', '1'),
  'P0001','END_INCOME_RECURRENCE_FIRST','deleting cash is not the series-ending operation');
select public.end_income_recurrence(:'weekly');
select public.end_income_recurrence(:'weekly');
reset role;
select public.generate_recurring_incomes(public.current_business_date(),14,:'owner');
select is((select sum(amount) from public.incomes where id in (:'weekly', :'child')
  and state = 'received' and not is_recurring),200::numeric,'root and received occurrence survive with cash intact');
select is((select count(*) from public.incomes where parent_recurring_id in (:'weekly', :'child')),
  0::bigint,'terminated series cannot regenerate under either root');

set local role authenticated;
select throws_ok(format('select public.delete_income(%L,%L,false)', :'weekly', '2'),
  'P0001','RECEIVED_INCOME_REQUIRES_CONFIRMATION','a stopped root still requires cash deletion confirmation');
select public.delete_income(:'weekly','2',true);
select is((select sum(amount) from public.incomes where id in (:'weekly', :'child')),100::numeric,
  'deleting the former root preserves the other received occurrence');
select is((select details->>'received_business_date' from public.financial_events
  where entity_id = :'weekly' and event_type = 'INCOME_DELETED'),
  (public.current_business_date()-7)::text,'cash deletion preserves the original movement date in the audit trail');
select is((select details->>'edit_revision' from public.financial_events
  where entity_id = :'weekly' and event_type = 'INCOME_DELETED'),
  '2','cash deletion audits the confirmed revision');

select set_config('request.jwt.claims',json_build_object('sub',:'stranger','session_id',:'stranger_session','role','authenticated')::text,true);
select throws_ok(format(
  $$select public.update_simple_account(%L,'Ajena',null,null,null,'ACCOUNT_RECEIVABLE',12,
    public.current_business_date()+20,'4')$$, :'editable'),
  'P0001','SIMPLE_ACCOUNT_NOT_FOUND','another user cannot edit the account');
select is(jsonb_array_length(public.get_finance_snapshot()->'payments'),0,
  'snapshot is filtered by caller RLS');
select set_config('request.jwt.claims',json_build_object('sub',:'owner','session_id',:'owner_session','role','authenticated')::text,true);
select is(jsonb_array_length(public.get_finance_snapshot()->'payments'),2,
  'snapshot includes both historical and present cash movements once');
select is(jsonb_typeof(public.get_finance_snapshot()->'payments'->0->'amount'),'string',
  'snapshot serializes money as decimal text rather than JSON numbers');
select results_eq(
  $$select * from public.preview_credit_plan('1000.00','0.000000','PERIODIC',3,'2028-01-31')$$,
  $$values ('333.33'::text,'1000.00'::text,'0.00'::text)$$,
  'application preview returns exact decimal text'
);

reset role;
select is((select count(*) from pg_constraint where convalidated and conname in (
  'credits_finite_amounts','installments_finite_positive_amounts','accounts_finite_amounts',
  'payments_finite_amount','incomes_finite_amount')),5::bigint,'all five monetary constraints cover historical rows');
select gen_random_uuid() as legacy_key \gset
insert into public.simple_accounts(user_id, request_id, title, type, initial_amount,
  remaining_balance, initial_due_date, due_date)
values (:'owner', :'legacy_key', 'Cuenta anterior', 'ACCOUNT_PAYABLE', 100.49, 100.49,
  public.current_business_date()+10, public.current_business_date()+10);
set local role authenticated;
select throws_ok(format(
  $$select public.create_simple_account('Cuenta anterior',null,null,null,'ACCOUNT_PAYABLE',100.49,
    public.current_business_date()+10,0,null,%L)$$, :'legacy_key'),
  'P0001','LEGACY_IDEMPOTENCY_KEY_REUSED','legacy retry without original receipt fails closed');
reset role;
select throws_ok(format(
  'update public.simple_accounts set initial_due_date = initial_due_date + 1 where id = %L', :'editable'),
  'P0001','INITIAL_DUE_DATE_IMMUTABLE','database protects original due date even for direct writes');
insert into public.incomes(user_id,title,amount,scheduled_date,state)
select :'owner','Batch income ' || n, .01, public.current_business_date(), 'pending'
from generate_series(1,1001) n;
set local role authenticated;
select is((select sum((item->>'amount')::numeric)
  from jsonb_array_elements(public.get_finance_snapshot()->'incomes') item
  where item->>'title' like 'Batch income %'),10.01::numeric,
  'snapshot does not lose cents past the 1000-row PostgREST limit');

select public.create_income('Ingreso histórico amplio', null, null, 999999999999.99,
  public.current_business_date()-365, false, null, true) as old_income \gset
select public.create_income('Dentro de proyección, fuera de agenda', null, null, .01,
  public.current_business_date()+28) as projection_income \gset
select public.create_category('Compromisos antiguos', 'SIMPLE_ACCOUNT') as old_category \gset
select public.create_simple_account('Obligación antigua',null,null,:'old_category','ACCOUNT_PAYABLE',
  101.25,public.current_business_date()-180,1.25,public.current_business_date()-190) as old_account \gset
select public.create_credit('Completado',null,null,null,100.01,0,'PERIODIC',1,
  public.current_business_date()-90,public.current_business_date()-60,1,
  public.current_business_date()-1) as completed \gset
select public.create_credit('Liquidado',null,null,null,100,0,'PERIODIC',2,
  public.current_business_date()-90,public.current_business_date()-60) as liquidated \gset
select public.settle_credit(:'liquidated',gen_random_uuid(),90,'100','100') as settlement \gset

select public.get_finance_overview_snapshot() as overview \gset
select is((:'overview'::jsonb->'registered'->>'inflow')::numeric,1000000000170.24::numeric,
  'overview adds historical income and collections with exact cents');
select is(:'overview'::jsonb->'registered'->>'outflow','191.26',
  'overview sums old account payment, completed installment and actual liquidation');
select ok(not exists(select from jsonb_array_elements(:'overview'::jsonb->'incomes') i where i->>'id'=:'old_income'),
  'old income contributes to the total without traveling in the calendar');
select ok(exists(select from jsonb_array_elements(:'overview'::jsonb->'incomes') i where i->>'id'=:'income'),
  'edited scheduled date does not displace a receipt from its effective week');
select ok(exists(select from jsonb_array_elements(:'overview'::jsonb->'incomes') i where i->>'id'=:'projection_income'),
  'projection still has its 28th day outside the five displayed weeks');
select is((select a->'category'->>'name' from jsonb_array_elements(:'overview'::jsonb->'accounts') a
  where a->>'id'=:'old_account'),'Compromisos antiguos','old open obligations retain their category');
select is((select p->>'credit_id' from jsonb_array_elements(:'overview'::jsonb->'payments') p
  where p->>'credit_title'='Completado'), :'completed', 'agenda retains the completed credit link through its installment');
select is((select p->>'amount' from jsonb_array_elements(:'overview'::jsonb->'payments') p
  where p->>'id'=:'settlement'),'90.00','agenda keeps the actual settlement amount');

select public.pay_simple_account(:'editable',1,gen_random_uuid());
select throws_ok(format(
  $$select public.update_simple_account(%L,'Bloqueada',null,null,null,'ACCOUNT_RECEIVABLE',12,
    public.current_business_date()+20,'4')$$, :'editable'),
  'P0001','SIMPLE_ACCOUNT_HAS_PAYMENTS','metadata edit is rejected after a payment');
select set_config('request.jwt.claims',json_build_object('sub',:'stranger','session_id',:'stranger_session','role','authenticated')::text,true);
select is(public.get_finance_overview_snapshot()->'registered',
  '{"inflow":"0","outflow":"0"}'::jsonb,'empty account sees zero exact totals, without another user''s history');
select is(public.get_finance_overview_snapshot()->'accounts','[]'::jsonb,'overview commitments are isolated by RLS');

select * from finish();
rollback;

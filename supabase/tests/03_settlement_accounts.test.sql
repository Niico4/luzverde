begin;

select plan(21);

insert into auth.users (
  id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
)
values (
  'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
  '00000000-0000-0000-0000-000000000000',
  'authenticated', 'authenticated', 'diana.pgtap@example.com',
  crypt('password123', gen_salt('bf')), now(), '{}',
  '{"legal":{"adult":true,"accepted":true,"authorized":true,"terms":"1","privacy":"1"},"first_name":"Diana"}', now(), now()
);

insert into auth.sessions (id,user_id) values (gen_random_uuid(),'dddddddd-dddd-4ddd-8ddd-dddddddddddd') returning id as session_id \gset
set local role authenticated;
select set_config('request.jwt.claims',json_build_object('sub','dddddddd-dddd-4ddd-8ddd-dddddddddddd','session_id',:'session_id','role','authenticated')::text,true);

-- ---------------------------------------------------------------------------
-- Credit settlement
-- ---------------------------------------------------------------------------
select public.create_credit(
  'Crédito a liquidar', 'Banco', null, null, 1000000, 24, 'EA', 12,
  public.current_business_date() - 60, public.current_business_date() - 30, 0, null, gen_random_uuid()
) as credit_id \gset

select id as first_installment from public.installments
where credit_id = :'credit_id' and installment_number = 1 \gset
select public.pay_installment(:'first_installment', gen_random_uuid());

select is((select contractual_remaining from public.get_credit_settlement_quote(:'credit_id')),
  '1027977.60', 'contractual quote includes the independently calculated future interest');
select throws_ok(format('select public.settle_credit(%L,gen_random_uuid(),950000,%L,%L)',
  :'credit_id', '1000000', '1121430.11'),
  'P0001', 'SETTLEMENT_QUOTE_CHANGED', 'a payment invalidates a previously displayed quote');

select public.settle_credit(:'credit_id', '22222222-2222-4222-8222-222222222222', 950000,
  '924635.07', '1027977.60') as settlement_payment \gset

select is((select state::text from public.credits where id = :'credit_id'),
  'liquidated', 'settlement closes the credit');
select is((select settlement_total from public.credits where id = :'credit_id'),
  950000::numeric, 'credit stores the confirmed actual amount');
select is((select amount from public.payments where id = :'settlement_payment'),
  950000::numeric, 'payment equals the confirmed amount and not the quote');
select is((select count(*) from public.installments where credit_id = :'credit_id'
  and state = 'settled' and paid_at is null and paid_business_date is null),
  11::bigint, 'the remaining schedule is explicitly settled without simulated payments');
select is((select contractual_remaining from public.get_credit_settlement_quote(:'credit_id')),
  '0', 'closed credit has no pending contractual amount');
select is(public.settle_credit(:'credit_id', '22222222-2222-4222-8222-222222222222', 950000,
  '924635.070', '1027977.60'), :'settlement_payment'::uuid, 'equal normalized settlement replays');
select throws_ok(format('select public.settle_credit(%L,%L,950001,%L,%L)',
  :'credit_id', '22222222-2222-4222-8222-222222222222', '924635.07', '1027977.60'),
  'P0001', 'IDEMPOTENCY_KEY_REUSED', 'replay with changed effective amount is rejected');
select throws_ok(format('select public.settle_credit(%L, %L, 950000, %L, %L)',
  :'credit_id', gen_random_uuid(), '924635.07', '1027977.60'),
  'P0001', 'CREDIT_NOT_ACTIVE', 'a settled credit cannot be settled again');

-- ---------------------------------------------------------------------------
-- Simple account partial / full payments
-- ---------------------------------------------------------------------------
select public.create_simple_account(
  'Deuda con Diana', null, 'Proveedor', null, 'ACCOUNT_PAYABLE', 1000,
  '2027-01-10', 0, null, gen_random_uuid()
) as account_id \gset

select public.pay_simple_account(:'account_id', 400, '33333333-3333-4333-8333-333333333333');

select is(
  (select remaining_balance from public.simple_accounts where id = :'account_id'),
  600::numeric,
  'a partial payment reduces the remaining balance'
);

select is(
  (select state::text from public.simple_accounts where id = :'account_id'),
  'pending',
  'a partially paid account keeps its pending state'
);

select throws_ok(
  format('select public.pay_simple_account(%L, %L, %L)', :'account_id', 700, gen_random_uuid()),
  'P0001',
  'PAYMENT_EXCEEDS_REMAINING_BALANCE',
  'overpayment is rejected'
);

select is(
  public.pay_simple_account(:'account_id', 400, '33333333-3333-4333-8333-333333333333'),
  (select id from public.payments where idempotency_key = '33333333-3333-4333-8333-333333333333'),
  'simple account payment replay is idempotent'
);

select public.pay_simple_account(:'account_id', 600, gen_random_uuid());

select is(
  (select state::text from public.simple_accounts where id = :'account_id'),
  'paid',
  'the account is paid once the balance reaches zero'
);

select is(
  (select count(*) from public.payments where simple_account_id = :'account_id'),
  2::bigint,
  'only two payments exist after replay and full payment'
);

-- ---------------------------------------------------------------------------
-- Rescheduling keeps the original due date
-- ---------------------------------------------------------------------------
select public.create_simple_account(
  'Cuenta reprogramable', null, 'Persona', null, 'ACCOUNT_PAYABLE', 500,
  '2027-01-10', 0, null, gen_random_uuid()
) as reschedulable_id \gset

select public.reschedule_simple_account(
  :'reschedulable_id', '2027-02-10', 'Acuerdo con la persona', '1',
  '44444444-4444-4444-8444-444444444444'
) as reschedule_id \gset

select is(
  (select due_date from public.simple_accounts where id = :'reschedulable_id'),
  '2027-02-10'::date,
  'rescheduling updates the effective due date'
);

select is(
  (select initial_due_date from public.simple_accounts where id = :'reschedulable_id'),
  '2027-01-10'::date,
  'rescheduling keeps the original due date immutable'
);

select is(
  (select state::text from public.simple_accounts where id = :'reschedulable_id'),
  'rescheduled',
  'rescheduled account has its own state'
);

select is(
  public.reschedule_simple_account(
    :'reschedulable_id', '2027-02-10', 'Acuerdo con la persona', '1',
    '44444444-4444-4444-8444-444444444444'
  ),
  :'reschedule_id'::uuid,
  'reschedule replay is idempotent'
);

select is(
  (select count(*) from public.rescheduling_records where simple_account_id = :'reschedulable_id'),
  1::bigint,
  'only one rescheduling record exists'
);

select * from finish();
rollback;

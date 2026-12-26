begin;

select plan(16);

insert into auth.users (
  id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
)
values (
  'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
  '00000000-0000-0000-0000-000000000000',
  'authenticated', 'authenticated', 'elena.pgtap@example.com',
  crypt('password123', gen_salt('bf')), now(), '{}',
  '{"legal":{"adult":true,"accepted":true,"authorized":true,"terms":"1","privacy":"1"},"first_name":"Elena"}', now(), now()
);

insert into auth.sessions (id,user_id) values (gen_random_uuid(),'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee') returning id as session_id \gset
set local role authenticated;
select set_config('request.jwt.claims',json_build_object('sub','eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee','session_id',:'session_id','role','authenticated')::text,true);

-- ---------------------------------------------------------------------------
-- Non-recurring income, already received
-- ---------------------------------------------------------------------------
select public.create_income(
  'Salario', null, null, 3000000, public.current_business_date(), false, null, true,
  gen_random_uuid()
) as received_id \gset

select is(
  (select state::text from public.incomes where id = :'received_id'),
  'received',
  'an income can be registered as already received'
);

select is(
  (select received_business_date from public.incomes where id = :'received_id'),
  public.current_business_date(),
  'the movement date is stored separately'
);

-- ---------------------------------------------------------------------------
-- Future income cannot be received early
-- ---------------------------------------------------------------------------
select public.create_income(
  'Ingreso futuro', null, null, 100000, public.current_business_date() + 10, false, null, false,
  gen_random_uuid()
) as future_id \gset

select throws_ok(
  format('select public.receive_income(%L, ''100000.00'', gen_random_uuid())', :'future_id'),
  'P0001',
  'FUTURE_INCOME_CANNOT_BE_RECEIVED',
  'a future income cannot be marked as received'
);

select public.create_income(
  'Ingreso de hoy', null, null, 150000, public.current_business_date(), false, null, false,
  gen_random_uuid()
) as today_id \gset

select gen_random_uuid() as receive_key \gset
select public.receive_income(:'today_id', '150000.00', :'receive_key') as today_received \gset

select is(
  (select state::text from public.incomes where id = :'today_id'),
  'received',
  'a due income can be marked as received'
);

select is(
  public.receive_income(:'today_id', '150000.00', :'receive_key'),
  :'today_received'::uuid,
  'receiving an income twice is idempotent'
);

-- ---------------------------------------------------------------------------
-- Recurring series generation
-- ---------------------------------------------------------------------------
select public.create_income(
  'Ingreso semanal', null, null, 200000, public.current_business_date(), true, 'WEEKLY', false,
  gen_random_uuid()
) as recurring_id \gset

reset role;
select public.generate_recurring_incomes(public.current_business_date(), 14, 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee') as generated \gset
set local role authenticated;

select is(:'generated'::integer, 2, 'weekly recurrence generates two occurrences in a 14-day horizon');

select is(
  (select count(*) from public.incomes where parent_recurring_id = :'recurring_id'),
  2::bigint,
  'generated occurrences are linked to the recurring series'
);

select is(
  (select generated_through from public.incomes where id = :'recurring_id'),
  public.current_business_date() + 14,
  'the series records how far it has been generated'
);

select public.end_income_recurrence(:'recurring_id');

select is(
  (select count(*) from public.incomes
   where parent_recurring_id = :'recurring_id' or (id = :'recurring_id' and is_recurring)),
  0::bigint,
  'ending a series stops its root and removes its future pending occurrences'
);

-- ---------------------------------------------------------------------------
-- Category scope validation
-- ---------------------------------------------------------------------------
select public.create_category('Categoría de crédito', 'CREDIT') as credit_category \gset

select throws_ok(
  format(
    'select public.create_income(%L, null, %L, 1000, public.current_business_date(), false, null, false, gen_random_uuid())',
    'Ingreso con categoría incorrecta', :'credit_category'
  ),
  'P0001',
  'INVALID_CATEGORY',
  'a credit category cannot be used for an income'
);

-- ---------------------------------------------------------------------------
-- Deleting a received income requires explicit confirmation
-- ---------------------------------------------------------------------------
select throws_ok(
  format('select public.delete_income(%L, %L, false)', :'received_id', '1'),
  'P0001',
  'RECEIVED_INCOME_REQUIRES_CONFIRMATION',
  'received income deletion requires confirmation'
);

select lives_ok(
  format('select public.delete_income(%L, %L, true)', :'received_id', '1'),
  'received income is deleted after confirmation'
);

select gen_random_uuid() as create_series_key \gset
select public.create_income('Retry series',null,null,100.49,public.current_business_date(),
  true,'WEEKLY',false,:'create_series_key') as retry_series \gset
select is(public.create_income('Retry series',null,null,100.49,public.current_business_date(),
  true,'WEEKLY',false,:'create_series_key'), :'retry_series'::uuid, 'same series request returns the original ID');
select throws_ok(format(
  $$select public.create_income('Retry series',null,null,100.50,public.current_business_date(),
    true,'WEEKLY',false,%L)$$, :'create_series_key'),
  'P0001','IDEMPOTENCY_KEY_REUSED','changed amount cannot reuse the creation key');
select is((select count(*) from public.incomes where request_id=:'create_series_key'),1::bigint,
  'only one root exists for the creation key');
select is((select count(*) from public.financial_events where entity_id=:'retry_series' and event_type='INCOME_CREATED'),
  1::bigint,'only one creation event exists after replay and mismatch');

select * from finish();
rollback;

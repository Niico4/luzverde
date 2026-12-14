begin;

select plan(15);

-- ---------------------------------------------------------------------------
-- Fixtures: two auth users. The auth trigger creates the profile and prefs.
-- ---------------------------------------------------------------------------
insert into auth.users (
  id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
)
values
  (
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    '00000000-0000-0000-0000-000000000000',
    'authenticated', 'authenticated', 'ana.pgtap@example.com',
    crypt('password123', gen_salt('bf')), now(), '{}',
    '{"legal":{"adult":true,"accepted":true,"authorized":true,"terms":"1","privacy":"1"},"first_name":"Ana","last_name":"A"}', now(), now()
  ),
  (
    'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
    '00000000-0000-0000-0000-000000000000',
    'authenticated', 'authenticated', 'beto.pgtap@example.com',
    crypt('password123', gen_salt('bf')), now(), '{}',
    '{"legal":{"adult":true,"accepted":true,"authorized":true,"terms":"1","privacy":"1"},"first_name":"Beto","last_name":"B"}', now(), now()
  );

select is(
  (select first_name from public.users where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
  'Ana',
  'auth trigger creates the public profile'
);

select is(
  (select count(*) from public.notification_preferences
   where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
  1::bigint,
  'auth trigger creates notification preferences'
);

-- ---------------------------------------------------------------------------
-- Ana creates one record of each kind through the public RPCs.
-- ---------------------------------------------------------------------------
insert into auth.sessions (id, user_id)
select gen_random_uuid(), id from auth.users where id in (
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
);
select id as ana_session from auth.sessions where user_id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' \gset
select id as beto_session from auth.sessions where user_id='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb' \gset
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','session_id',:'ana_session','role','authenticated')::text,true);

select lives_ok(
  $$select public.create_credit(
      'Crédito de Ana', 'Banco', null, null, 1000000, 24, 'EA', 6,
      current_date, current_date + 30, 0, null, gen_random_uuid()
    )$$,
  'Ana creates a credit'
);

select lives_ok(
  $$select public.create_simple_account(
      'Cuenta de Ana', null, 'Persona', null, 'ACCOUNT_PAYABLE', 500000,
      current_date + 10, 0, null, gen_random_uuid()
    )$$,
  'Ana creates a simple account'
);

select lives_ok(
  $$select public.create_income(
      'Ingreso de Ana', null, null, 2000000, current_date, false, null, false,
      gen_random_uuid()
    )$$,
  'Ana creates an income'
);

select is((select count(*) from public.credits), 1::bigint, 'Ana reads her own credit');
select is((select count(*) from public.simple_accounts), 1::bigint, 'Ana reads her own account');
select is((select count(*) from public.incomes), 1::bigint, 'Ana reads her own income');
select id as ana_credit from public.credits \gset
reset role;
select set_config('test.ana_installment', (select id from public.installments where credit_id=:'ana_credit' order by installment_number limit 1)::text, true);

-- ---------------------------------------------------------------------------
-- Beto must not see or mutate Ana's data.
-- ---------------------------------------------------------------------------
reset role;
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','session_id',:'beto_session','role','authenticated')::text,true);

select is((select count(*) from public.credits), 0::bigint, 'Beto cannot read Ana credits');
select is((select count(*) from public.simple_accounts), 0::bigint, 'Beto cannot read Ana accounts');
select is((select count(*) from public.installments), 0::bigint, 'Beto cannot read Ana installments');

select is(
  (select contractual_remaining from public.get_credit_settlement_quote(:'ana_credit')),
  '0',
  'settlement quote for someone else is always zero'
);

select throws_ok(
  $$select public.pay_installment(
      current_setting('test.ana_installment')::uuid, gen_random_uuid()
    )$$,
  'P0001',
  'INSTALLMENT_NOT_FOUND',
  'Beto cannot pay an installment that is not his'
);

select throws_ok(
  $$insert into public.credits default values$$,
  '42501',
  null,
  'authenticated users have no direct INSERT grant on credits'
);

reset role;
select set_config('request.jwt.claims', json_build_object('sub','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','session_id',:'ana_session','role','authenticated')::text,true);

select is(
  (select count(*) from public.credits where title = 'Crédito de Ana'),
  1::bigint,
  'Ana still sees exactly her credit after Beto attempts'
);

select * from finish();
rollback;

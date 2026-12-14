begin;

select plan(9);

insert into auth.users (
  id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
)
values (
  'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
  '00000000-0000-0000-0000-000000000000',
  'authenticated', 'authenticated', 'carla.pgtap@example.com',
  crypt('password123', gen_salt('bf')), now(), '{}',
  '{"legal":{"adult":true,"accepted":true,"authorized":true,"terms":"1","privacy":"1"},"first_name":"Carla"}', now(), now()
);

insert into auth.sessions (id,user_id) values (gen_random_uuid(),'cccccccc-cccc-4ccc-8ccc-cccccccccccc') returning id as session_id \gset
set local role authenticated;
select set_config('request.jwt.claims',json_build_object('sub','cccccccc-cccc-4ccc-8ccc-cccccccccccc','session_id',:'session_id','role','authenticated')::text,true);

select public.create_credit(
  'Crédito cronológico', 'Banco', null, null, 300000, 0, 'PERIODIC', 3,
  current_date, '2027-01-15', 0, null, gen_random_uuid()
) as credit_id \gset

select id as first_installment
from public.installments
where credit_id = :'credit_id' and installment_number = 1 \gset

select id as second_installment
from public.installments
where credit_id = :'credit_id' and installment_number = 2 \gset

select id as third_installment
from public.installments
where credit_id = :'credit_id' and installment_number = 3 \gset

select throws_ok(
  format('select public.pay_installment(%L, %L)', :'second_installment', gen_random_uuid()),
  'P0001',
  'CHRONOLOGICAL_PAYMENT_REQUIRED',
  'cannot skip an earlier pending installment'
);

select public.pay_installment(:'first_installment', '11111111-1111-4111-8111-111111111111') as first_payment \gset

select is(
  public.pay_installment(:'first_installment', '11111111-1111-4111-8111-111111111111'),
  :'first_payment'::uuid,
  'replaying the same idempotency key returns the same payment'
);

select is(
  (select count(*) from public.payments where idempotency_key = '11111111-1111-4111-8111-111111111111'),
  1::bigint,
  'only one payment row exists after replay'
);

select throws_ok(
  format('select public.pay_installment(%L, %L)', :'second_installment', '11111111-1111-4111-8111-111111111111'),
  'P0001',
  'IDEMPOTENCY_KEY_REUSED',
  'reusing a key for another installment is rejected'
);

select lives_ok(
  format('select public.pay_installment(%L, %L)', :'second_installment', gen_random_uuid()),
  'the next installment can be paid after the earlier one'
);

select lives_ok(
  format('select public.pay_installment(%L, %L)', :'third_installment', gen_random_uuid()),
  'the final installment can be paid'
);

select is(
  (select state::text from public.credits where id = :'credit_id'),
  'completed',
  'credit becomes completed when every installment is paid'
);

select is(
  (select count(*) from public.installments
   where credit_id = :'credit_id' and state in ('paid', 'paid_late')),
  3::bigint,
  'all installments are marked as paid'
);

select is(
  (select count(*) from public.payments where credit_id is null and installment_id in (
    :'first_installment', :'second_installment', :'third_installment'
  )),
  3::bigint,
  'three immutable payment records exist'
);

select * from finish();
rollback;

begin;
select no_plan();
select gen_random_uuid() as owner, gen_random_uuid() as other,
  gen_random_uuid() as sid, gen_random_uuid() as other_sid \gset
insert into auth.users(id,email,raw_user_meta_data)
values (:'owner', :'owner' || '@credit-detail.test',
  '{"legal":{"adult":true,"accepted":true,"authorized":true,"terms":"1","privacy":"1"}}'),
  (:'other', :'other' || '@credit-detail.test',
  '{"legal":{"adult":true,"accepted":true,"authorized":true,"terms":"1","privacy":"1"}}');
insert into auth.sessions(id,user_id) values (:'sid', :'owner'), (:'other_sid', :'other');
select set_config('request.jwt.claims', json_build_object(
  'sub', :'owner', 'session_id', :'sid', 'role', 'authenticated')::text, true);
set local role authenticated;

select public.create_credit('Crédito',null,null,null,100,0,'PERIODIC',2,
  public.current_business_date(),public.current_business_date()+1) as credit \gset
select id as installment from public.installments
  where credit_id=:'credit' and installment_number=1 \gset
select is((public.get_credit_detail_snapshot(:'credit')->'credit'->>'id'),
  :'credit','snapshot includes the selected credit');
select is(jsonb_array_length(public.get_credit_detail_snapshot(:'credit')->'installments'),
  2,'snapshot includes all installments');
select is((public.get_credit_detail_snapshot(:'credit')->'settlement_quote'->>'contractual_remaining'),
  '100.00','snapshot reuses the exact settlement quote');
select is(jsonb_array_length(public.get_credit_detail_snapshot(:'credit')->'payments'),
  0,'initial history is empty');
select is(public.get_credit_detail_snapshot(gen_random_uuid()),null::jsonb,
  'missing credit has no snapshot');

select public.pay_installment(:'installment',gen_random_uuid());
select is((public.get_credit_detail_snapshot(:'credit')->'installments'->0->>'state'),
  'paid','payment changes the corresponding installment state');
select is((public.get_credit_detail_snapshot(:'credit')->'settlement_quote'->>'contractual_remaining'),
  '50.00','payment changes the quote in the same snapshot');
select is(jsonb_array_length(public.get_credit_detail_snapshot(:'credit')->'payments'),
  1,'payment appears exactly once');
select is((public.get_credit_detail_snapshot(:'credit')->'payments'->0->>'amount'),
  '50.00','payment retains decimal representation');

select public.settle_credit(:'credit',gen_random_uuid(),45, '50.00','50.00');
select is((public.get_credit_detail_snapshot(:'credit')->'credit'->>'state'),
  'liquidated','settlement changes credit state');
select is((public.get_credit_detail_snapshot(:'credit')->'installments'->1->>'state'),
  'settled','settlement changes remaining installment state');
select is((public.get_credit_detail_snapshot(:'credit')->'settlement_quote'->>'contractual_remaining'),
  '0','settled quote has zero contractual remainder');
select is(jsonb_array_length(public.get_credit_detail_snapshot(:'credit')->'payments'),
  2,'settlement appears alongside installment payment');
select is((public.get_credit_detail_snapshot(:'credit')->'credit'->>'edit_revision'),
  (select edit_revision from public.credits_decimal where id=:'credit'),
  'snapshot retains the edit revision');

select set_config('request.jwt.claims', json_build_object(
  'sub', :'other', 'session_id', :'other_sid', 'role', 'authenticated')::text, true);
select is(public.get_credit_detail_snapshot(:'credit'),null::jsonb,
  'another user cannot retrieve the snapshot');
select is(has_function_privilege('authenticated',
  'public.get_credit_detail_snapshot(uuid)', 'EXECUTE'),true,
  'authenticated may execute the detail snapshot');
select is(has_function_privilege('anon',
  'public.get_credit_detail_snapshot(uuid)', 'EXECUTE'),false,
  'anonymous users cannot execute the detail snapshot');

select * from finish();
rollback;

begin;
select no_plan();
select gen_random_uuid() as owner, gen_random_uuid() as other,
  gen_random_uuid() as sid, gen_random_uuid() as other_sid \gset
insert into auth.users(id,email,raw_user_meta_data)
values (:'owner', :'owner' || '@account-detail.test',
  '{"legal":{"adult":true,"accepted":true,"authorized":true,"terms":"1","privacy":"1"}}'),
  (:'other', :'other' || '@account-detail.test',
  '{"legal":{"adult":true,"accepted":true,"authorized":true,"terms":"1","privacy":"1"}}');
insert into auth.sessions(id,user_id) values (:'sid', :'owner'), (:'other_sid', :'other');
select set_config('request.jwt.claims', json_build_object(
  'sub', :'owner', 'session_id', :'sid', 'role', 'authenticated')::text, true);
set local role authenticated;

select public.create_simple_account('Cuenta',null,null,null,'ACCOUNT_PAYABLE',100,
  public.current_business_date()+1) as account \gset
select is((public.get_simple_account_detail_snapshot(:'account')->'account'->>'remaining_balance'),
  '100.00','initial account balance is exact text');
select is((public.get_simple_account_detail_snapshot(:'account')->'payments'->>'total'),
  '0','initial payment count is zero');
select is(public.get_simple_account_detail_snapshot(gen_random_uuid()),null::jsonb,
  'missing account has no snapshot');

select public.pay_simple_account(:'account',40,gen_random_uuid());
select is((public.get_simple_account_detail_snapshot(:'account')->'account'->>'remaining_balance'),
  '60.00','payment changes the balance');
select is((public.get_simple_account_detail_snapshot(:'account')->'payments'->>'total'),
  '1','payment appears in the same snapshot');
select is((public.get_simple_account_detail_snapshot(:'account')->'payments'->'rows'->0->>'amount'),
  '40.00','payment amount retains decimal representation');
select edit_revision as revision from public.simple_accounts_decimal where id=:'account' \gset
select public.reschedule_simple_account(:'account',public.current_business_date()+10,
  'Acuerdo',:'revision');
select is((public.get_simple_account_detail_snapshot(:'account')->'account'->>'due_date'),
  (public.current_business_date()+10)::text,'reprogrammed date appears');
select is((public.get_simple_account_detail_snapshot(:'account')->'reschedules'->>'total'),
  '1','rescheduling appears in the same snapshot');
select is((public.get_simple_account_detail_snapshot(:'account')->'reschedules'->'rows'->0->>'previous_due_date'),
  (public.current_business_date()+1)::text,'history retains previous due date');

select count(public.pay_simple_account(:'account',1,gen_random_uuid())) from generate_series(1,26);
select is((public.get_simple_account_detail_snapshot(:'account')->'payments'->>'total'),
  '27','total includes all payments');
select is(jsonb_array_length(public.get_simple_account_detail_snapshot(:'account')->'payments'->'rows'),
  25,'first page remains limited to 25');
select is((public.get_simple_account_detail_snapshot(:'account',2)->'payments'->>'page'),
  '2','second page is available');
select is(jsonb_array_length(public.get_simple_account_detail_snapshot(:'account',2)->'payments'->'rows'),
  2,'second page contains the remaining records');
select is((public.get_simple_account_detail_snapshot(:'account',99,99)->'payments'->>'page'),
  '1','out-of-range payment page falls back to first');
select is((public.get_simple_account_detail_snapshot(:'account',1,99)->'reschedules'->>'page'),
  '1','out-of-range rescheduling page falls back to first');

select id as oldest from public.payments where simple_account_id=:'account'
order by business_date,recorded_at,id limit 1 \gset
select is((public.get_simple_account_detail_snapshot(:'account',1,1,:'oldest')->'payments'->>'page'),
  '2','movement anchor selects its page');
select ok(exists (
  select 1 from jsonb_array_elements(
    public.get_simple_account_detail_snapshot(:'account',1,1,:'oldest')->'payments'->'rows'
  ) p where p->>'id'=:'oldest'
),'selected page contains the anchored movement');
select is((public.get_simple_account_detail_snapshot(:'account')->'account'->>'edit_revision'),
  (select edit_revision from public.simple_accounts_decimal where id=:'account'),
  'edit revision is preserved');

select set_config('request.jwt.claims', json_build_object(
  'sub', :'other', 'session_id', :'other_sid', 'role', 'authenticated')::text, true);
select is(public.get_simple_account_detail_snapshot(:'account'),null::jsonb,
  'another user cannot retrieve the snapshot');
select is(has_function_privilege('anon',
  'public.get_simple_account_detail_snapshot(uuid,integer,integer,uuid)', 'EXECUTE'),false,
  'anonymous users cannot execute the snapshot');

select * from finish();
rollback;

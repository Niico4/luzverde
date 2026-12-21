begin;
select no_plan();

select gen_random_uuid() as owner, gen_random_uuid() as other,
  gen_random_uuid() as owner_session, gen_random_uuid() as other_session \gset
insert into auth.users (id,email,raw_user_meta_data) values
  (:'owner', :'owner' || '@obligations.test', '{"legal":{"adult":true,"accepted":true,"authorized":true,"terms":"1","privacy":"1"}}'),
  (:'other', :'other' || '@obligations.test', '{"legal":{"adult":true,"accepted":true,"authorized":true,"terms":"1","privacy":"1"}}');
insert into auth.sessions (id,user_id) values (:'owner_session', :'owner'), (:'other_session', :'other');
select id as system_category from public.categories where is_system and entity_scope = 'CREDIT' order by id limit 1 \gset

set local role authenticated;
select set_config('request.jwt.claims', json_build_object(
  'sub', :'owner', 'session_id', :'owner_session', 'role', 'authenticated')::text, true);
select public.create_credit('Crédito pagado',null,null,:'system_category',null,null,null,1,
  public.current_business_date()-2,public.current_business_date()-1,
  1,public.current_business_date()-1,gen_random_uuid(),'KNOWN',12.34) as credit \gset
select public.set_category_hidden(:'system_category',true);
select public.create_simple_account('Cuenta pagada',null,null,null,'ACCOUNT_PAYABLE',15.49,
  public.current_business_date(),15.49,public.current_business_date()) as account \gset
select public.create_income('Ingreso histórico',null,null,7.25,public.current_business_date(),false,null,true);

create temp table snapshots as
select public.get_finance_snapshot() as original, public.get_obligations_snapshot() as compact;

select set_eq(
  $$select jsonb_object_keys(compact) from snapshots$$,
  $$values ('today'),('categories'),('credits'),('accounts'),('installments')$$,
  'snapshot exposes only the obligations contract');
select ok((select original->'today' = compact->'today'
  and original->'credits' @> (compact->'credits')
  and original->'accounts' @> (compact->'accounts')
  and original->'installments' @> (compact->'installments') from snapshots),
  'snapshot preserves the date and projected row values');
select ok((select compact->'credits' @> jsonb_build_array(jsonb_build_object('id', :'credit', 'state', 'completed'))
  and compact->'accounts' @> jsonb_build_array(jsonb_build_object('id', :'account', 'state', 'paid'))
  and compact->'installments' @> '[{"state":"paid","total_amount":"12.34"}]'::jsonb
  from snapshots), 'closed cards and progress rows retain their exact decimal strings');
select ok((select jsonb_array_length(compact->'categories') = 1
  and compact->'categories'->0->>'id' = :'system_category'
  from snapshots), 'referenced hidden system category retains its label on existing cards');
select ok((select jsonb_array_length(original->'payments') = 2
  and jsonb_array_length(original->'incomes') = 1 from snapshots),
  'legacy contract still includes historical movements');

select set_config('request.jwt.claims', json_build_object(
  'sub', :'other', 'session_id', :'other_session', 'role', 'authenticated')::text, true);
select results_eq(
  $$select jsonb_array_length(s->'credits'), jsonb_array_length(s->'accounts'),
    jsonb_array_length(s->'installments'), jsonb_array_length(s->'categories')
    from public.get_obligations_snapshot() s$$,
  $$values (0,0,0,0)$$, 'another user sees no obligations or referenced categories');

select ok((select not prosecdef and provolatile = 's'
    and proconfig @> array['search_path=public, pg_temp']
  from pg_proc where oid = 'public.get_obligations_snapshot()'::regprocedure),
  'snapshot is stable and uses invoker permissions with an explicit search path');
select ok(bool_and(has_table_privilege('authenticated', c.oid, 'SELECT')
    and c.reloptions @> array['security_invoker=true']),
  'authenticated can read projected decimal views under invoker RLS')
from pg_class c where c.oid in ('public.credits_decimal'::regclass,
  'public.simple_accounts_decimal'::regclass, 'public.installments_decimal'::regclass);

select * from finish();
rollback;

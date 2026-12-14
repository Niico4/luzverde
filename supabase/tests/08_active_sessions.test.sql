begin;
select no_plan();

select gen_random_uuid() as owner, gen_random_uuid() as other,
  gen_random_uuid() as missing_session \gset
insert into auth.users (id,email,raw_user_meta_data) values
  (:'owner', :'owner' || '@session.test', '{"legal":{"adult":true,"accepted":true,"authorized":true,"terms":"1","privacy":"1"}}'),
  (:'other', :'other' || '@session.test', '{"legal":{"adult":true,"accepted":true,"authorized":true,"terms":"1","privacy":"1"}}');
insert into auth.sessions (id,user_id) values (gen_random_uuid(),:'owner') returning id as first_session \gset
insert into auth.sessions (id,user_id) values (gen_random_uuid(),:'owner') returning id as second_session \gset
insert into auth.sessions (id,user_id) values (gen_random_uuid(),:'other') returning id as other_session \gset
insert into auth.sessions (id,user_id,not_after)
  values (gen_random_uuid(),:'owner',statement_timestamp()-interval '1 second') returning id as expired_session \gset

select is((select count(*) from pg_policies
  where schemaname='public' and policyname='active_session_required'
    and permissive='RESTRICTIVE' and cmd='SELECT' and roles='{authenticated}'),
  12::bigint,'all twelve session policies are restrictive');
select is_empty($$
  select c.relname from pg_class c
  where c.relnamespace='public'::regnamespace and c.relkind='r'
    and has_table_privilege('authenticated',c.oid,'SELECT')
    and not exists (
      select from pg_policy where polrelid=c.oid
        and polname='active_session_required' and not polpermissive
    )
$$,'no authenticated-readable public table lacks the session policy');
select is_empty($$
  select c.relname from pg_class c
  where c.relnamespace='public'::regnamespace and c.relkind='v'
    and has_table_privilege('authenticated',c.oid,'SELECT')
    and not coalesce(c.reloptions @> array['security_invoker=true'],false)
$$,'authenticated-readable views enforce the caller policies');
select is_empty($$
  select p.proname from pg_proc p
  where p.pronamespace='public'::regnamespace and p.prosecdef
    and p.prorettype<>'trigger'::regtype
    and has_function_privilege('authenticated',p.oid,'EXECUTE')
    and p.proname not in ('preview_credit_plan','accept_current_documents','has_current_acceptance')
    and (p.prosrc not like '%require_user_id%'
      or not has_function_privilege(p.proowner,'luzverde_private.has_active_session()','EXECUTE'))
$$,'user definer RPCs call require_user_id and their owner can use the predicate');
select ok(not has_table_privilege('authenticated','auth.sessions','SELECT'),
  'authenticated has no direct access to session rows');
select ok(not has_function_privilege('anon','luzverde_private.has_active_session()','EXECUTE'),
  'anon cannot directly invoke the session predicate');
select ok(not has_function_privilege('service_role','luzverde_private.has_active_session()','EXECUTE'),
  'service_role does not need to invoke the session predicate');

set local role authenticated;
select set_config('request.jwt.claims',
  json_build_object('sub',:'other','session_id',:'other_session','role','authenticated')::text,true);
select public.create_income('Other private income',null,null,20,public.current_business_date()) as other_income \gset
select set_config('request.jwt.claims',
  json_build_object('sub',:'owner','session_id',:'first_session','role','authenticated')::text,true);
select public.create_income('Own private income',null,null,10,public.current_business_date()) as own_income \gset
select is((select count(*) from public.incomes_decimal where id=:'own_income'),1::bigint,
  'active session reads its own income through an invoker view');
select is((select count(*) from public.incomes_decimal where id=:'other_income'),0::bigint,
  'active session does not acquire access to another owner');

create function pg_temp.assert_invalid_session(owner_id uuid, session_id text, reason text)
returns setof text language plpgsql as $$
begin
  perform set_config('request.jwt.claims',
    json_build_object('sub',owner_id,'session_id',session_id,'role','authenticated')::text,true);
  return next ok(not luzverde_private.has_active_session(), reason || ': predicate denies');
  return next is((select count(*) from public.incomes_decimal),0::bigint,reason || ': direct SQL sees no rows');
  return next throws_ok('select luzverde_private.check_api_session()', 'PT401','SESSION_INVALID',reason || ': HTTP hook denies');
  return next throws_ok('select public.refresh_my_financial_state()', 'PT401','SESSION_INVALID',reason || ': definer RPC denies');
end;
$$;

select * from pg_temp.assert_invalid_session(:'owner',null,'missing session claim');
select * from pg_temp.assert_invalid_session(:'owner','bad-uuid','invalid session ID');
select * from pg_temp.assert_invalid_session(:'owner',:'missing_session','unknown session ID');
select * from pg_temp.assert_invalid_session(:'owner',:'other_session','wrong session owner');
select * from pg_temp.assert_invalid_session(:'owner',:'expired_session','expired not_after');

select set_config('request.jwt.claims',
  json_build_object('session_id',:'first_session','role','authenticated')::text,true);
select ok(not luzverde_private.has_active_session(),'missing sub is not a valid session');
select is((select count(*) from public.incomes_decimal),0::bigint,'missing sub reads no rows through RLS');
select throws_ok('select luzverde_private.check_api_session()','PT401','SESSION_INVALID','hook rejects missing sub');
select throws_ok('select public.refresh_my_financial_state()','PT401','SESSION_INVALID','RPC rejects missing sub without the hook');

select set_config('request.jwt.claims',
  json_build_object('sub','bad-uuid','session_id',:'first_session','role','authenticated')::text,true);
select ok(not luzverde_private.has_active_session(),'malformed sub is not a valid session');
-- The original ownership policy still calls auth.uid() independently of the session predicate.
select throws_ok('select count(*) from public.incomes_decimal','22P02',null,'RLS fails closed with malformed sub');
select throws_ok('select luzverde_private.check_api_session()','PT401','SESSION_INVALID','hook rejects malformed sub');
select throws_ok('select public.refresh_my_financial_state()','PT401','SESSION_INVALID','RPC rejects malformed sub without the hook');

reset role;
delete from auth.sessions where id=:'first_session';
set local role authenticated;
select * from pg_temp.assert_invalid_session(:'owner',:'first_session','revoked first session');
select set_config('request.jwt.claims',
  json_build_object('sub',:'owner','session_id',:'second_session','role','authenticated')::text,true);
select lives_ok('select luzverde_private.check_api_session()', 'sibling session survives revocation');
select is((select count(*) from public.incomes where id=:'own_income'),1::bigint,
  'sibling session still reads the same owner data');

reset role;
set local role service_role;
select set_config('request.jwt.claims','{"role":"service_role"}',true);
select lives_ok('select luzverde_private.check_api_session()', 'service hook accepts no end-user session');
reset role;
select * from finish();
rollback;

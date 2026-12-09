begin;
create extension if not exists pgtap with schema extensions;
create extension if not exists dblink with schema extensions;
set local search_path = public, extensions;
select no_plan();
select pg_advisory_xact_lock(hashtext('luzverde:financial-concurrency-tests'));

-- Independent connections are required: a single pgTAP transaction cannot
-- exercise a lock wait or see a committed idempotency receipt from another RPC.
select extensions.dblink_connect('finance_a', 'user=postgres dbname='
  || current_database() || ' application_name=finance_a');
select extensions.dblink_connect('finance_b', 'user=postgres dbname='
  || current_database() || ' application_name=finance_b');
select gen_random_uuid() as owner, gen_random_uuid() as account_key,
  gen_random_uuid() as credit_key, gen_random_uuid() as reschedule_key \gset
select extensions.dblink_exec('finance_a', format(
  'insert into auth.users (id,email,raw_user_meta_data) values (%L,%L,%L)',
  :'owner', :'owner' || '@concurrency.example', '{}'));
select extensions.dblink_exec('finance_a', format(
  'set request.jwt.claim.sub = %L; set statement_timeout = %L', :'owner','8s'));
select extensions.dblink_exec('finance_b', format(
  'set role authenticated; set request.jwt.claim.sub = %L; set statement_timeout = %L', :'owner','8s'));

create function pg_temp.wait_for_finance_b_lock()
returns boolean language plpgsql as $$
begin
  for attempt in 1..300 loop
    perform pg_stat_clear_snapshot();
    if exists (select 1 from pg_stat_activity
      where application_name = 'finance_b' and wait_event_type = 'Lock') then
      return true;
    end if;
    perform pg_sleep(.01);
  end loop;
  return false;
end;
$$;

select format($$select public.create_simple_account('Concurrente',null,null,null,'ACCOUNT_PAYABLE',100,
  public.current_business_date()+10,0,null,%L)$$, :'account_key') as create_sql \gset
select extensions.dblink_exec('finance_a','begin; set local role authenticated');
select id as account from extensions.dblink('finance_a', :'create_sql') as t(id uuid) \gset
select extensions.dblink_send_query('finance_b', :'create_sql');
select ok(pg_temp.wait_for_finance_b_lock(),'concurrent duplicate create waits before writing');
select extensions.dblink_exec('finance_a','commit');
select is((select id from extensions.dblink_get_result('finance_b') as t(id uuid)),
  :'account'::uuid,'both concurrent requests return one durable account ID');
select * from extensions.dblink_get_result('finance_b') as t(id uuid);

select extensions.dblink_exec('finance_a','begin; set local role authenticated');
select id from extensions.dblink('finance_a', format(
  'select public.pay_simple_account(%L,60,gen_random_uuid())', :'account')) as t(id uuid);
select is((select array[(snapshot->'accounts'->0->>'remaining_balance')::numeric,
    jsonb_array_length(snapshot->'payments')::numeric]
  from extensions.dblink('finance_b','select public.get_finance_snapshot()') as t(snapshot jsonb)),
  array[100.00,0::numeric],'snapshot sees both old balance and old payments before commit');
select extensions.dblink_send_query('finance_b', format(
  'select public.pay_simple_account(%L,60,gen_random_uuid())', :'account'));
select ok(pg_temp.wait_for_finance_b_lock(),'second payment waits on the same account');
select extensions.dblink_exec('finance_a','commit');
select * from extensions.dblink_get_result('finance_b',false) as t(id uuid);
select alike(extensions.dblink_error_message('finance_b'),'%PAYMENT_EXCEEDS_REMAINING_BALANCE%',
  'overlapping payments cannot both consume the old balance');
select * from extensions.dblink_get_result('finance_b',false) as t(id uuid);
select is((select array[(snapshot->'accounts'->0->>'remaining_balance')::numeric,
    (snapshot->'payments'->0->>'amount')::numeric]
  from extensions.dblink('finance_b','select public.get_finance_snapshot()') as t(snapshot jsonb)),
  array[40.00,60.00],'snapshot sees the new balance and matching payment after commit');

select format(
  'select public.reschedule_simple_account(%L,public.current_business_date()+20,%L,%L)',
  :'account','Acuerdo',:'reschedule_key') as reschedule_sql \gset
select extensions.dblink_exec('finance_a','begin; set local role authenticated');
select id as reschedule from extensions.dblink('finance_a', :'reschedule_sql') as t(id uuid) \gset
select extensions.dblink_send_query('finance_b', :'reschedule_sql');
select ok(pg_temp.wait_for_finance_b_lock(),'duplicate reschedule waits for the first receipt');
select extensions.dblink_exec('finance_a','commit');
select is((select id from extensions.dblink_get_result('finance_b') as t(id uuid)),
  :'reschedule'::uuid,'concurrent reprogramming returns the same history entry');
select * from extensions.dblink_get_result('finance_b') as t(id uuid);

select id as credit from extensions.dblink('finance_a', format(
  $$select public.create_credit('Carrera',null,null,null,100,0,'PERIODIC',2,
    public.current_business_date(),public.current_business_date()+10,0,null,%L)$$,
  :'credit_key')) as t(id uuid) \gset
select id as installment from extensions.dblink('finance_a', format(
  'select id from public.installments where credit_id = %L and installment_number = 1', :'credit'))
  as t(id uuid) \gset

select extensions.dblink_exec('finance_a','begin');
select id from extensions.dblink('finance_a', format(
  'select id from public.credits where id = %L for update', :'credit')) as t(id uuid);
select extensions.dblink_send_query('finance_b', format(
  'select public.pay_installment(%L,gen_random_uuid())', :'installment'));
select ok(pg_temp.wait_for_finance_b_lock(),'installment payment waits at the credit lock');
select extensions.dblink_exec('finance_a','set local role authenticated');
select lives_ok(format($$select * from extensions.dblink('finance_a', %L) as t(id uuid)$$,
  format('select public.settle_credit(%L,gen_random_uuid(),90,%L,%L)', :'credit','100','100')),
  'settlement can lock the installments while payment waits for the parent');
select extensions.dblink_exec('finance_a','commit');
select * from extensions.dblink_get_result('finance_b',false) as t(id uuid);
select alike(extensions.dblink_error_message('finance_b'),'%INSTALLMENT_NOT_PAYABLE%',
  'losing payment observes the settled installment rather than recording a second outflow');
select * from extensions.dblink_get_result('finance_b',false) as t(id uuid);
select is((select n from extensions.dblink('finance_a',format(
  'select count(*) from public.payments where user_id = %L', :'owner')) as t(n bigint)),
  2::bigint,'only the winning account payment and effective settlement were recorded');

-- Clean only this random fixture via the privileged test connection, including
-- append-only rows. The outer pgTAP rollback cannot undo remote commits.
select extensions.dblink_exec('finance_a', format($cleanup$
  begin;
  alter table public.financial_events disable trigger financial_events_immutable;
  alter table public.payments disable trigger payments_immutable;
  delete from public.financial_events where user_id = %1$L;
  delete from public.financial_requests where user_id = %1$L;
  delete from public.payments where user_id = %1$L;
  delete from public.installments where user_id = %1$L;
  delete from public.credits where user_id = %1$L;
  delete from public.rescheduling_records where user_id = %1$L;
  delete from public.simple_accounts where user_id = %1$L;
  delete from public.notification_preferences where user_id = %1$L;
  delete from public.users where id = %1$L;
  delete from auth.users where id = %1$L;
  alter table public.payments enable trigger payments_immutable;
  alter table public.financial_events enable trigger financial_events_immutable;
  commit;
$cleanup$, :'owner'));
select extensions.dblink_disconnect('finance_a');
select extensions.dblink_disconnect('finance_b');
select * from finish(true);
rollback;

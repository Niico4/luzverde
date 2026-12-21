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
  gen_random_uuid() as credit_key, gen_random_uuid() as reschedule_key,
  gen_random_uuid() as session_id \gset
select extensions.dblink_exec('finance_a', format(
  'insert into auth.users (id,email,raw_user_meta_data) values (%L,%L,%L)',
  :'owner', :'owner' || '@concurrency.example', '{"legal":{"adult":true,"accepted":true,"authorized":true,"terms":"1","privacy":"1"}}'));
select extensions.dblink_exec('finance_a', format(
  'insert into auth.sessions (id,user_id) values (%L,%L)', :'session_id', :'owner'));
select json_build_object('sub',:'owner','session_id',:'session_id','role','authenticated')::text as claims \gset
select extensions.dblink_exec('finance_a', format(
  'set request.jwt.claims = %L; set statement_timeout = %L', :'claims','8s'));
select extensions.dblink_exec('finance_b', format(
  'set role authenticated; set request.jwt.claims = %L; set statement_timeout = %L', :'claims','8s'));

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
select is((select array[(snapshot->'accounts'->0->>'remaining_balance')::numeric,
    (snapshot->'registered'->>'outflow')::numeric]
  from extensions.dblink('finance_b','select public.get_finance_overview_snapshot()') as t(snapshot jsonb)),
  array[100.00,0::numeric], 'overview sees the old commitment and registered total together');
select is((select snapshot->'accounts'->0->>'remaining_balance'
  from extensions.dblink('finance_b','select public.get_obligations_snapshot()') as t(snapshot jsonb)),
  '100.00', 'obligations sees the old account balance before payment commits');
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
select is((select array[(snapshot->'accounts'->0->>'remaining_balance')::numeric,
    (snapshot->'registered'->>'outflow')::numeric]
  from extensions.dblink('finance_b','select public.get_finance_overview_snapshot()') as t(snapshot jsonb)),
  array[40.00,60.00], 'overview sees the committed commitment and registered total together');
select is((select snapshot->'accounts'->0->>'remaining_balance'
  from extensions.dblink('finance_b','select public.get_obligations_snapshot()') as t(snapshot jsonb)),
  '40.00', 'obligations sees the new balance after payment commits');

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

select extensions.dblink_connect('obligations_reader', 'user=postgres dbname=' || current_database());
select extensions.dblink_exec('obligations_reader', format(
  'set role authenticated; set request.jwt.claims = %L; set statement_timeout = %L', :'claims','8s'));
create function pg_temp.obligation_credit_states(p_credit uuid)
returns text[] language sql as $$
  select array[(select c->>'state' from jsonb_array_elements(snapshot->'credits') c
                where c->>'id' = p_credit::text)] ||
    array(select i->>'state' from jsonb_array_elements(snapshot->'installments') i
          where i->>'credit_id' = p_credit::text)
  from extensions.dblink('obligations_reader', 'select public.get_obligations_snapshot()') as t(snapshot jsonb);
$$;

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
select is(pg_temp.obligation_credit_states(:'credit'), array['active','pending','pending'],
  'obligations sees the active credit and both pending installments before settlement commits');
select extensions.dblink_exec('finance_a','commit');
select is(pg_temp.obligation_credit_states(:'credit'), array['liquidated','settled','settled'],
  'obligations sees the liquidated credit and both settled installments after commit');
select extensions.dblink_disconnect('obligations_reader');
select * from extensions.dblink_get_result('finance_b',false) as t(id uuid);
select alike(extensions.dblink_error_message('finance_b'),'%INSTALLMENT_NOT_PAYABLE%',
  'losing payment observes the settled installment rather than recording a second outflow');
select * from extensions.dblink_get_result('finance_b',false) as t(id uuid);
select is((select n from extensions.dblink('finance_a',format(
  'select count(*) from public.payments where user_id = %L', :'owner')) as t(n bigint)),
  2::bigint,'only the winning account payment and effective settlement were recorded');

select id as editable_credit from extensions.dblink('finance_a',
  $$select public.create_credit('Edición concurrente',null,null,null,100,0,'PERIODIC',2,
    public.current_business_date(),public.current_business_date()+10)$$) as t(id uuid) \gset
select id as editable_installment from extensions.dblink('finance_a', format(
  'select id from public.installments where credit_id=%L and installment_number=1',
  :'editable_credit')) as t(id uuid) \gset
select format($$select public.update_credit(%L,'Editado',null,null,null,100,0,'PERIODIC',2,
  public.current_business_date(),public.current_business_date()+10)$$, :'editable_credit')
  as edit_sql \gset
select extensions.dblink_exec('finance_a','begin; set local role authenticated');
select id from extensions.dblink('finance_a', :'edit_sql') as t(id uuid);
select extensions.dblink_send_query('finance_b', format(
  'select public.pay_installment(%L,gen_random_uuid())', :'editable_installment'));
select ok(pg_temp.wait_for_finance_b_lock(),'payment waits for the metadata edit to commit');
select extensions.dblink_exec('finance_a','commit');
select id as edited_credit_payment from extensions.dblink_get_result('finance_b') as t(id uuid) \gset
select * from extensions.dblink_get_result('finance_b') as t(id uuid);
select is((select installment_id from extensions.dblink('finance_a',format(
  'select installment_id from public.payments where id=%L', :'edited_credit_payment')) as t(installment_id uuid)),
  :'editable_installment'::uuid,'payment still references the original installment after metadata edit');

select extensions.dblink_exec('finance_a','begin; set local role authenticated');
select id from extensions.dblink('finance_a', format(
  $$select public.pay_installment(id,gen_random_uuid()) from public.installments
    where credit_id=%L and installment_number=2$$, :'editable_credit')) as t(id uuid);
select extensions.dblink_send_query('finance_b', :'edit_sql');
select ok(pg_temp.wait_for_finance_b_lock(),'metadata edit waits while the final payment holds the credit lock');
select extensions.dblink_exec('finance_a','commit');
select * from extensions.dblink_get_result('finance_b',false) as t(id uuid);
select alike(extensions.dblink_error_message('finance_b'),'%CREDIT_NOT_EDITABLE%',
  'metadata edit observes the credit closed by the winning payment');
select * from extensions.dblink_get_result('finance_b',false) as t(id uuid);

select gen_random_uuid() as known_payment_key \gset
select id as known_credit from extensions.dblink('finance_a',
  $$select public.create_credit('Carrera conocida',null,null,null,null,null,null,2,
    public.current_business_date(),public.current_business_date()+10,0,null,gen_random_uuid(),'KNOWN',50.49)$$)
  as t(id uuid) \gset
select id as known_installment from extensions.dblink('finance_a', format(
  'select id from public.installments where credit_id = %L and installment_number = 1', :'known_credit'))
  as t(id uuid) \gset
select extensions.dblink_exec('finance_a','begin; set local role authenticated');
select id as known_payment from extensions.dblink('finance_a', format(
  'select public.pay_installment(%L,%L)', :'known_installment', :'known_payment_key'))
  as t(id uuid) \gset
select extensions.dblink_send_query('finance_b', format(
  'select public.pay_installment(%L,%L)', :'known_installment', :'known_payment_key'));
select ok(pg_temp.wait_for_finance_b_lock(),'a concurrent known installment retry waits for the winner');
select extensions.dblink_exec('finance_a','commit');
select is((select id from extensions.dblink_get_result('finance_b') as t(id uuid)),
  :'known_payment'::uuid,'known installment retry returns the same payment');
select * from extensions.dblink_get_result('finance_b') as t(id uuid);
select is((select amount from extensions.dblink('finance_a',format(
  'select sum(amount) from public.payments where installment_id=%L', :'known_installment')) as t(amount numeric)),
  50.49::numeric,'known installment generates one exact outflow under contention');

select format($$select public.update_credit(%L,'No editable',null,null,null,null,null,null,2,
  public.current_business_date(),public.current_business_date()+10,'KNOWN',50.49)$$,
  :'known_credit') as known_edit_sql \gset
select throws_ok(format($$select * from extensions.dblink('finance_b', %L) as t(id uuid)$$,
  :'known_edit_sql'), 'P0001', 'CREDIT_HAS_PAYMENTS', 'metadata edit cannot bypass payment history');

select id as series from extensions.dblink('finance_a',
  $$select public.create_income('Serie concurrente',null,null,100.25,
    public.current_business_date(),true,'WEEKLY')$$) as t(id uuid) \gset
select extensions.dblink_exec('finance_a','begin; set local role authenticated');
select is((select (result->>'incomes_generated')::int from extensions.dblink('finance_a',
  'select public.refresh_my_financial_state()') as t(result jsonb)),4,
  'individual maintenance materializes four periods while holding the series lock');
-- Inspect the global transaction's own writes, then roll it back.
select extensions.dblink_exec('finance_b','reset role; begin; set local role service_role');
select extensions.dblink_send_query('finance_b','select public.run_daily_maintenance()');
select ok(pg_temp.wait_for_finance_b_lock(),'overlapping global maintenance waits for the individual transaction');
select extensions.dblink_exec('finance_a','commit');
select * from extensions.dblink_get_result('finance_b') as t(result jsonb);
select * from extensions.dblink_get_result('finance_b') as t(result jsonb);
select extensions.dblink_exec('finance_b','reset role');
select is((select counts from extensions.dblink('finance_b',format(
  $$select array[(select count(*) from public.incomes where parent_recurring_id=%1$L),
    (select count(distinct generated_period) from public.incomes where parent_recurring_id=%1$L),
    (select count(*) from public.financial_events where event_type='INCOME_GENERATED'
      and details->>'parent_recurring_id'=%1$L)]$$, :'series')) as t(counts bigint[])),
  array[4,4,4]::bigint[],'concurrent workers leave four unique periods and four generation events');
select extensions.dblink_exec('finance_b','rollback');

-- A covered root held by a different transaction must not delay refresh.
select extensions.dblink_exec('finance_a', format(
  'begin; update public.incomes set title = title where id = %L', :'series'));
select extensions.dblink_exec('finance_b','begin; set local role authenticated; set local lock_timeout = ''500ms''');
select is((select (result->>'incomes_generated')::int from extensions.dblink('finance_b',
  'select public.refresh_my_financial_state()') as t(result jsonb)), 0,
  'individual refresh does not wait for a write lock on a covered root');
select extensions.dblink_exec('finance_b','rollback');
select extensions.dblink_exec('finance_a','rollback');

-- A pending root is rechecked after a concurrent edit commits. The new
-- terms apply to new children, while the contractual anchor stays fixed.
select id as pending_series from extensions.dblink('finance_a',
  $$select public.create_income('Serie por editar',null,null,10,
    public.current_business_date(),true,'WEEKLY')$$) as t(id uuid) \gset
select extensions.dblink_exec('finance_a','begin; set local role authenticated');
select id from extensions.dblink('finance_a', format(
  $$select public.update_income(%L,'Serie editada',null,null,12.25,
    public.current_business_date()+1,true,'WEEKLY')$$, :'pending_series')) as t(id uuid);
select extensions.dblink_exec('finance_b','begin; set local role authenticated');
select extensions.dblink_send_query('finance_b','select public.refresh_my_financial_state()');
select ok(pg_temp.wait_for_finance_b_lock(),'individual refresh waits for an edit on a pending root');
select extensions.dblink_exec('finance_a','commit');
select is((select (result->>'incomes_generated')::int
  from extensions.dblink_get_result('finance_b') as t(result jsonb)), 4,
  'refresh resumes and generates pending periods after the edit');
select * from extensions.dblink_get_result('finance_b') as t(result jsonb);
select is((select n from extensions.dblink('finance_b',format(
  $$select count(*) from public.incomes where parent_recurring_id=%L
    and amount=12.25 and scheduled_date=public.current_business_date()+7$$,
  :'pending_series')) as t(n bigint)), 1::bigint,
  'generation uses edited terms on the original calendar');
select extensions.dblink_exec('finance_b','rollback');

select extensions.dblink_exec('finance_a','begin; set local role authenticated');
select * from extensions.dblink('finance_a', format(
  'select public.end_income_recurrence(%L)::text', :'pending_series')) as t(result text);
select extensions.dblink_exec('finance_b','begin; set local role authenticated');
select extensions.dblink_send_query('finance_b','select public.refresh_my_financial_state()');
select ok(pg_temp.wait_for_finance_b_lock(),'individual refresh waits for an end operation on a pending root');
select extensions.dblink_exec('finance_a','commit');
select is((select (result->>'incomes_generated')::int
  from extensions.dblink_get_result('finance_b') as t(result jsonb)), 0,
  'READ COMMITTED recheck skips the ended series');
select * from extensions.dblink_get_result('finance_b') as t(result jsonb);
select extensions.dblink_exec('finance_b','rollback');

select id from extensions.dblink('finance_a',
  $$select public.create_income('Segunda serie concurrente',null,null,25,
    public.current_business_date(),true,'WEEKLY')$$) as t(id uuid);
select gen_random_uuid() as other_owner, gen_random_uuid() as other_session \gset
select extensions.dblink_exec('finance_b','reset role');
select extensions.dblink_exec('finance_b', format(
  $$insert into auth.users (id,email,raw_user_meta_data) values (%L,%L,'{"legal":{"adult":true,"accepted":true,"authorized":true,"terms":"1","privacy":"1"}}');
    insert into auth.sessions (id,user_id) values (%L,%L)$$,
  :'other_owner', :'other_owner' || '@concurrency.example', :'other_session', :'other_owner'));
select extensions.dblink_exec('finance_a','begin; set local role authenticated');
select is((select (result->>'incomes_generated')::int from extensions.dblink('finance_a',
  'select public.refresh_my_financial_state()') as t(result jsonb)), 4,
  'the first individual refresh fills the second series');

select extensions.dblink_exec('finance_b',format(
  'begin; set local role authenticated; set local lock_timeout = ''500ms''; set local request.jwt.claims = %L',
  json_build_object('sub',:'other_owner','session_id',:'other_session','role','authenticated')::text));
select id from extensions.dblink('finance_b',
  $$select public.create_income('Serie de otro usuario',null,null,15,
    public.current_business_date(),true,'WEEKLY')$$) as t(id uuid);
select is((select (result->>'incomes_generated')::int from extensions.dblink('finance_b',
  'select public.refresh_my_financial_state()') as t(result jsonb)), 4,
  'a different user fills their own series without waiting for the first user''s pending root');
select extensions.dblink_exec('finance_b','rollback');

select extensions.dblink_exec('finance_b','begin; set local role authenticated');
select extensions.dblink_send_query('finance_b','select public.refresh_my_financial_state()');
select ok(pg_temp.wait_for_finance_b_lock(),'a second individual refresh waits on the same pending root');
select extensions.dblink_exec('finance_a','commit');
select is((select (result->>'incomes_generated')::int
  from extensions.dblink_get_result('finance_b') as t(result jsonb)), 0,
  'the waiting worker sees the committed cursor and adds no periods');
select * from extensions.dblink_get_result('finance_b') as t(result jsonb);
select extensions.dblink_exec('finance_b','rollback');
select extensions.dblink_exec('finance_b', format(
  'begin; delete from public.notification_preferences where user_id=%L; delete from public.users where id=%L;
    delete from auth.users where id=%L; commit', :'other_owner', :'other_owner', :'other_owner'));

-- The fault trigger is installed and removed within the same remote
-- transaction. Only the fixture and the failed run can become visible.
select extensions.dblink_exec('finance_a','begin; set local role authenticated');
select id as obs_account from extensions.dblink('finance_a',
  $$select public.create_simple_account('OBS-01',null,null,null,'ACCOUNT_PAYABLE',
    100.49,public.current_business_date()-2)$$) as t(id uuid) \gset
select id as obs_root from extensions.dblink('finance_a',
  $$select public.create_income('OBS-01',null,null,20.25,public.current_business_date(),
    true,'WEEKLY')$$) as t(id uuid) \gset
select extensions.dblink_exec('finance_a', format($fixture$
  reset role;
  update public.simple_accounts set state='pending' where id=%1$L;
  set local obs01.account_id = %1$L;
  set local obs01.root_id = %2$L;
  create function public.obs01_finance_fixture() returns trigger language plpgsql as $body$
  begin
    if new.simple_account_id is distinct from current_setting('obs01.account_id')::uuid then
      return new;
    end if;
    if not exists (select from public.simple_accounts where id=new.simple_account_id and state='overdue')
      or not exists (select from public.incomes where parent_recurring_id=current_setting('obs01.root_id')::uuid)
      or not exists (select from public.financial_events where event_type='INCOME_GENERATED'
        and details->>'parent_recurring_id'=current_setting('obs01.root_id')) then
      raise exception 'Fixture did not reach partial financial work';
    end if;
    raise exception using errcode='P0012', message='Internal OBS-01 test diagnostic';
  end;
  $body$;
  create trigger obs01_finance_fixture before insert on public.notifications
    for each row execute function public.obs01_finance_fixture();
  set local role service_role;
$fixture$, :'obs_account', :'obs_root'));
select result as obs_failed, result->>'run_id' as obs_failed_id
from extensions.dblink('finance_a','select public.run_daily_maintenance()') as t(result jsonb) \gset
select is(:'obs_failed'::jsonb - 'run_id', jsonb_build_object(
  'date',public.current_business_date(),'status','failed','code','MAINTENANCE_FAILED'),
  'functional failure exposes no partial counters or internal diagnosis');
select extensions.dblink_exec('finance_a',
  'reset role; drop trigger obs01_finance_fixture on public.notifications;
    drop function public.obs01_finance_fixture(); commit');
select is((select result from extensions.dblink('finance_b',format(
  $$select jsonb_build_object('status',status,'error',error,'summary',summary,
    'timestamps_ordered',finished_at >= started_at) from public.automation_runs where id=%L$$,
  :'obs_failed_id')) as t(result jsonb)), jsonb_build_object(
    'status','failed','error','MAINTENANCE_FAILED','timestamps_ordered',true,
    'summary',jsonb_build_object('date',public.current_business_date(),'phase','notifications','sqlstate','P0012')),
  'another transaction sees the committed sanitized failure by run_id');
select is((select result from extensions.dblink('finance_b',format(
  $$select jsonb_build_object('account_state',(select state from public.simple_accounts where id=%1$L),
    'cursor',(select generated_through from public.incomes where id=%2$L),
    'children',(select count(*) from public.incomes where parent_recurring_id=%2$L),
    'events',(select count(*) from public.financial_events where details->>'parent_recurring_id'=%2$L),
    'notices',(select count(*) from public.notifications where simple_account_id=%1$L))$$,
  :'obs_account', :'obs_root')) as t(result jsonb)),
  '{"account_state":"pending","cursor":null,"children":0,"events":0,"notices":0}'::jsonb,
  'the committed failed run did not retain partial finance writes');

select extensions.dblink_exec('finance_a','begin; set local role service_role');
select result as obs_success, result->>'run_id' as obs_success_id
from extensions.dblink('finance_a','select public.run_daily_maintenance()') as t(result jsonb) \gset
select extensions.dblink_exec('finance_a','commit');
select is((select result from extensions.dblink('finance_b',format(
  $$select summary || jsonb_build_object('run_id',id,'status',status)
    from public.automation_runs where id=%L and error is null and finished_at >= started_at$$,
  :'obs_success_id')) as t(result jsonb)), :'obs_success'::jsonb,
  'another transaction sees the committed success and matching counters by run_id');
select is(:'obs_success'::jsonb->>'status','success','recovery commits a successful run');
select extensions.dblink_exec('finance_b','begin; set local role authenticated');
select is((select (result->>'incomes_generated')::int from extensions.dblink('finance_b',
  'select public.refresh_my_financial_state()') as t(result jsonb)), 0,
  'individual refresh observes the committed recovery without repeating periods');
select extensions.dblink_exec('finance_b','commit');
select is((select counts from extensions.dblink('finance_b',format(
  $$select array[(select count(*) from public.incomes where parent_recurring_id=%1$L),
    (select count(*) from public.financial_events where details->>'parent_recurring_id'=%1$L),
    (select count(*) from public.notifications where simple_account_id=%2$L)]$$,
  :'obs_root', :'obs_account')) as t(counts bigint[])), array[4,4,1]::bigint[],
  'recovery leaves one set of occurrences, generation events and notices');

select extensions.dblink_exec('finance_a',format(
  'update auth.users set email_confirmed_at=now() where id=%L', :'owner'));
select id as reminder_account from extensions.dblink('finance_a',
  $$select public.create_simple_account('Recordatorio concurrente',null,null,null,
    'ACCOUNT_PAYABLE',1,public.current_business_date())$$) as t(id uuid) \gset
select extensions.dblink_exec('finance_b','reset role');
select extensions.dblink_exec('finance_a','begin');
select n from extensions.dblink('finance_a',format(
  'select public.generate_due_notifications(public.current_business_date(),%L)', :'owner')) as t(n integer);
select extensions.dblink_send_query('finance_b',format(
  'select public.generate_due_notifications(public.current_business_date(),%L)', :'owner'));
select ok(pg_temp.wait_for_finance_b_lock(),'concurrent generation waits for the unique event');
select extensions.dblink_exec('finance_a','commit');
select is((select n from extensions.dblink_get_result('finance_b') as t(n integer)),0,
  'a concurrent generator does not produce a second reminder');
select * from extensions.dblink_get_result('finance_b') as t(n integer);
select extensions.dblink_exec('finance_a','begin');
select id as reminder_delivery, lease as reminder_lease from extensions.dblink('finance_a',format(
  $$select d.id,d.lease from public.claim_notification_deliveries(60,'notification',%1$L) d
    where exists (select from public.notifications n where n.id=any(d.notification_ids)
      and n.simple_account_id=%2$L and n.notification_type='DUE_TODAY')$$,
  :'owner', :'reminder_account')) as t(id uuid,lease uuid) \gset
select is((select n from extensions.dblink('finance_b',format(
  'select count(*) from public.claim_notification_deliveries(60,''notification'',%L) where id=%L',
  :'owner', :'reminder_delivery')) as t(n bigint)),0::bigint,
  'a second worker cannot claim the same locked delivery');
select extensions.dblink_exec('finance_a','commit');
select extensions.dblink_exec('finance_a','begin; set local role authenticated');
select extensions.dblink_exec('finance_a','do $$begin perform public.update_notification_preferences(false); end$$;');
select extensions.dblink_send_query('finance_b',format(
  'select public.authorize_email_delivery(%L,%L)', :'reminder_delivery', :'reminder_lease'));
select ok(pg_temp.wait_for_finance_b_lock(),'authorization waits for the concurrent preference write');
select extensions.dblink_exec('finance_a','commit');
select is((select result->>'reason' from extensions.dblink_get_result('finance_b') as t(result jsonb)),
  'preferences_disabled','confirmed opt-out wins before SMTP authorization');
select * from extensions.dblink_get_result('finance_b') as t(result jsonb);

select gen_random_uuid() as feedback_key \gset
select format('select public.submit_feedback(%L,''bug'',''Concurrent feedback'',''settings'')', :'feedback_key') as feedback_sql \gset
select extensions.dblink_exec('finance_a','begin; set local role authenticated');
select id as feedback_report from extensions.dblink('finance_a', :'feedback_sql') as t(id uuid) \gset
select extensions.dblink_send_query('finance_b', :'feedback_sql');
select ok(pg_temp.wait_for_finance_b_lock(),'concurrent feedback waits for request serialization');
select extensions.dblink_exec('finance_a','commit');
select is((select id from extensions.dblink_get_result('finance_b') as t(id uuid)), :'feedback_report'::uuid,
  'concurrent replay returns the original report');
select * from extensions.dblink_get_result('finance_b') as t(id uuid);

select n from extensions.dblink('finance_a',
  $$select count(public.submit_feedback(gen_random_uuid(),'other','Fill feedback quota','settings')) from generate_series(1,3)$$
) as t(n bigint);
select extensions.dblink_exec('finance_a','begin; set local role authenticated');
select id from extensions.dblink('finance_a',
  $$select public.submit_feedback(gen_random_uuid(),'other','Last feedback slot','settings')$$) as t(id uuid);
select extensions.dblink_send_query('finance_b',
  $$select public.submit_feedback(gen_random_uuid(),'other','Concurrent sixth report','settings')$$);
select ok(pg_temp.wait_for_finance_b_lock(),'the sixth report waits for the fifth to commit');
select extensions.dblink_exec('finance_a','commit');
select * from extensions.dblink_get_result('finance_b',false) as t(id uuid);
select ok(extensions.dblink_error_message('finance_b') like '%FEEDBACK_RATE_LIMIT_EXCEEDED%',
  'the waiting sixth report exceeds quota');
select * from extensions.dblink_get_result('finance_b') as t(id uuid);

select extensions.dblink_exec('finance_a','begin');
select ok(exists(select from extensions.dblink('finance_a',format(
  'select report_id from public.reserve_feedback_reports(10) where report_id=%L', :'feedback_report'))
  as t(id uuid)),'first feedback worker reserves the report');
select ok(not exists(select from extensions.dblink('finance_b',format(
  'select report_id from public.reserve_feedback_reports(10) where report_id=%L', :'feedback_report'))
  as t(id uuid)),'second feedback worker skips the locked report');
select extensions.dblink_exec('finance_a','rollback');

-- Clean only this random fixture via the privileged test connection, including
-- append-only rows. The outer pgTAP rollback cannot undo remote commits.
select extensions.dblink_exec('finance_a', format($cleanup$
  begin;
  alter table public.financial_events disable trigger financial_events_immutable;
  alter table public.payments disable trigger payments_immutable;
  delete from public.financial_events where user_id = %1$L;
  delete from public.financial_requests where user_id = %1$L;
  delete from public.payments where user_id = %1$L;
  delete from public.incomes where user_id = %1$L;
  delete from public.installments where user_id = %1$L;
  delete from public.credits where user_id = %1$L;
  delete from public.rescheduling_records where user_id = %1$L;
  delete from public.notifications where user_id = %1$L;
  delete from public.automation_runs where id in (%2$L,%3$L);
  delete from public.simple_accounts where user_id = %1$L;
  delete from public.notification_preferences where user_id = %1$L;
  delete from public.users where id = %1$L;
  delete from auth.users where id = %1$L;
  alter table public.payments enable trigger payments_immutable;
  alter table public.financial_events enable trigger financial_events_immutable;
  commit;
$cleanup$, :'owner', :'obs_failed_id', :'obs_success_id'));
select extensions.dblink_disconnect('finance_a');
select extensions.dblink_disconnect('finance_b');
select * from finish(true);
rollback;

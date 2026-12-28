begin;
create extension if not exists pgtap with schema extensions;
create extension if not exists dblink with schema extensions;
set local search_path = public, extensions;
select no_plan();

-- Two real sessions: the second operation blocks, then detects a conflict.
select extensions.dblink_connect('h1_a', 'user=postgres dbname='
  || current_database() || ' application_name=h1_a');
select extensions.dblink_connect('h1_b', 'user=postgres dbname='
  || current_database() || ' application_name=h1_b');
select gen_random_uuid() as owner, gen_random_uuid() as sid \gset
select extensions.dblink_exec('h1_a',format(
  $$insert into auth.users(id,email,raw_user_meta_data)
    values (%L,%L,'{"legal":{"adult":true,"accepted":true,"authorized":true,"terms":"1","privacy":"1"}}');
    insert into auth.sessions(id,user_id) values (%L,%L)$$,
  :'owner',:'owner' || '@h1-concurrency.test',:'sid',:'owner'));
select json_build_object('sub',:'owner','session_id',:'sid','role','authenticated')::text
  as claims \gset
select extensions.dblink_exec('h1_a',format(
  'set request.jwt.claims=%L; set statement_timeout=%L',:'claims','8s'));
select extensions.dblink_exec('h1_b',format(
  'set role authenticated; set request.jwt.claims=%L; set statement_timeout=%L',
  :'claims','8s'));
select extensions.dblink_exec('h1_b',$sql$
  create function pg_temp.h1_try(p_sql text) returns text
  language plpgsql as $fn$
  begin
    execute p_sql;
    return 'unexpected success';
  exception when others then
    return sqlerrm;
  end
  $fn$
$sql$);

create function pg_temp.wait_for_h1_b_lock()
returns boolean language plpgsql as $$
begin
  for attempt in 1..300 loop
    perform pg_stat_clear_snapshot();
    if exists (select 1 from pg_stat_activity
      where application_name='h1_b' and wait_event_type='Lock') then
      return true;
    end if;
    perform pg_sleep(.01);
  end loop;
  return false;
end;
$$;

select id as credit from extensions.dblink('h1_a',
  $$select public.create_credit('Base',null,null,null,100,0,'PERIODIC',2,
    public.current_business_date()-1,public.current_business_date()+1)$$)
  as t(id uuid) \gset
select format($$select public.update_credit(%L,'A',null,null,null,100,0,'PERIODIC',2,
  public.current_business_date()-1,public.current_business_date()+1,
  'CALCULATED',null,'1')$$,
  :'credit') as credit_a_sql \gset
select format($$select public.update_credit(%L,'Base',null,'B description',null,100,0,'PERIODIC',2,
  public.current_business_date()-1,public.current_business_date()+1,
  'CALCULATED',null,'1')$$,
  :'credit') as credit_b_sql \gset
select extensions.dblink_exec('h1_a','begin; set local role authenticated');
select id from extensions.dblink('h1_a',:'credit_a_sql') as t(id uuid);
select extensions.dblink_send_query('h1_b',format(
  'select pg_temp.h1_try(%L)',:'credit_b_sql'));
select ok(pg_temp.wait_for_h1_b_lock(),
  'credit: the second stale edit waits for the first edit lock');
select extensions.dblink_exec('h1_a','commit');
select is((select result from extensions.dblink_get_result('h1_b') as t(result text)),
  'CREDIT_EDIT_CONFLICT','credit: waiting stale edit is rejected');
select * from extensions.dblink_get_result('h1_b') as t(result text);
select ok((select title='A' and description is null and edit_revision=2
  from extensions.dblink('h1_a',format(
    'select title,description,edit_revision from public.credits where id=%L',:'credit'))
    as t(title text,description text,edit_revision bigint)),
  'credit: conflict preserves the first edit and revision');
select is((select n from extensions.dblink('h1_a',format(
  $$select count(*) from public.financial_events
    where entity_id=%L and event_type='CREDIT_UPDATED'$$,:'credit')) as t(n bigint)),
  1::bigint,'credit: waiting conflict writes no second audit event');

select id as account from extensions.dblink('h1_a',
  $$select public.create_simple_account('Base',null,null,null,'ACCOUNT_PAYABLE',100,
    public.current_business_date()+10,0,null,gen_random_uuid())$$)
  as t(id uuid) \gset
select format($$select public.update_simple_account(%L,'A',null,null,null,
  'ACCOUNT_PAYABLE',100,public.current_business_date()+10,'1')$$,
  :'account') as account_a_sql \gset
select format($$select public.update_simple_account(%L,'Base','B description',null,null,
  'ACCOUNT_PAYABLE',100,public.current_business_date()+10,'1')$$,
  :'account') as account_b_sql \gset
select extensions.dblink_exec('h1_a','begin; set local role authenticated');
select id from extensions.dblink('h1_a',:'account_a_sql') as t(id uuid);
select extensions.dblink_send_query('h1_b',format(
  'select pg_temp.h1_try(%L)',:'account_b_sql'));
select ok(pg_temp.wait_for_h1_b_lock(),
  'account: the second stale edit waits for the first edit lock');
select extensions.dblink_exec('h1_a','commit');
select is((select result from extensions.dblink_get_result('h1_b') as t(result text)),
  'SIMPLE_ACCOUNT_EDIT_CONFLICT','account: waiting stale edit is rejected');
select * from extensions.dblink_get_result('h1_b') as t(result text);
select ok((select title='A' and description is null and edit_revision=2
  from extensions.dblink('h1_a',format(
    'select title,description,edit_revision from public.simple_accounts where id=%L',:'account'))
    as t(title text,description text,edit_revision bigint)),
  'account: conflict preserves the first edit and revision');
select is((select n from extensions.dblink('h1_a',format(
  $$select count(*) from public.financial_events
    where entity_id=%L and event_type='SIMPLE_ACCOUNT_UPDATED'$$,:'account')) as t(n bigint)),
  1::bigint,'account: waiting conflict writes no second audit event');

select id as due_account from extensions.dblink('h1_a',
  $$select public.create_simple_account('Due',null,null,null,'ACCOUNT_PAYABLE',100,
    public.current_business_date()+10,0,null,gen_random_uuid())$$)
  as t(id uuid) \gset
select format($$select public.reschedule_simple_account(%L,
  public.current_business_date()+20,'First','1',gen_random_uuid())$$,
  :'due_account') as due_a_sql \gset
select format($$select public.reschedule_simple_account(%L,
  public.current_business_date()+30,'Second','1',gen_random_uuid())$$,
  :'due_account') as due_b_sql \gset
select extensions.dblink_exec('h1_a','begin; set local role authenticated');
select id from extensions.dblink('h1_a',:'due_a_sql') as t(id uuid);
select extensions.dblink_send_query('h1_b',format(
  'select pg_temp.h1_try(%L)',:'due_b_sql'));
select ok(pg_temp.wait_for_h1_b_lock(),
  'reschedule: a second request waits for the first account lock');
select extensions.dblink_exec('h1_a','commit');
select is((select result from extensions.dblink_get_result('h1_b') as t(result text)),
  'SIMPLE_ACCOUNT_RESCHEDULE_CONFLICT',
  'reschedule: the waiting request sees the new revision and fails');
select * from extensions.dblink_get_result('h1_b') as t(result text);
select ok((select edit_revision=2 and due_date=public.current_business_date()+20
  from extensions.dblink('h1_a',format(
    'select edit_revision,due_date from public.simple_accounts where id=%L',:'due_account'))
    as t(edit_revision bigint,due_date date)),
  'reschedule: the winning due date and revision survive');
select is((select n from extensions.dblink('h1_a',format(
  $$select count(*) from public.rescheduling_records where simple_account_id=%L$$,
  :'due_account')) as t(n bigint)),1::bigint,
  'reschedule: conflict does not add a history record');
select is((select n from extensions.dblink('h1_a',format(
  $$select count(*) from public.financial_events
    where entity_id=%L and event_type='SIMPLE_ACCOUNT_RESCHEDULED'$$,
  :'due_account')) as t(n bigint)),1::bigint,
  'reschedule: conflict does not add an audit event');

-- The audit trigger deliberately forbids deletion, including ON DELETE CASCADE.
-- Remove only this synthetic user's audit rows with trigger execution disabled
-- for this local cleanup transaction, then restore triggers before the cascade.
select extensions.dblink_exec('h1_a','reset role');
select extensions.dblink_exec('h1_a',format(
  $$begin;
    set local session_replication_role=replica;
    delete from public.financial_events where user_id=%L;
    set local session_replication_role=origin;
    delete from auth.users where id=%L;
    commit$$,:'owner',:'owner'));
select extensions.dblink_disconnect('h1_a');
select extensions.dblink_disconnect('h1_b');
select * from finish();
rollback;

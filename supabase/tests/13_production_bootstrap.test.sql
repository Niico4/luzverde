begin;
set local search_path = public, extensions;
select no_plan();

create temp view api_relations as
select oid, relname, relkind, relowner, relacl, relrowsecurity, reloptions
from pg_class
where relnamespace = 'public'::regnamespace and relkind in ('r', 'p', 'v', 'm', 'f', 'S');

select ok(relrowsecurity, relname || ': RLS')
from api_relations where relkind in ('r', 'p');

select ok(coalesce(reloptions @> array['security_invoker=true'], false),
  relname || ': invoker view')
from api_relations where relkind in ('v', 'm', 'f');

select is(
  has_any_column_privilege('authenticated', oid, 'SELECT'),
  relname in (
    'users', 'notification_preferences', 'categories', 'hidden_categories',
    'credits', 'installments', 'simple_accounts', 'rescheduling_records',
    'payments', 'incomes', 'notifications', 'financial_events',
    'credits_decimal', 'installments_decimal', 'simple_accounts_decimal',
    'incomes_decimal', 'payments_decimal'
  ), relname || ': authenticated reads only approved relations')
from api_relations where relkind <> 'S';

select ok(
  not has_table_privilege(role_name, oid,
    'INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN')
  and not has_any_column_privilege(role_name, oid, 'INSERT, UPDATE, REFERENCES')
  and (role_name = 'authenticated' or not has_any_column_privilege(role_name, oid, 'SELECT')),
  relname || ': no unintended access for ' || role_name)
from api_relations
cross join (values ('anon'), ('authenticated'), ('service_role')) roles(role_name)
where relkind <> 'S';

select ok(not has_sequence_privilege(role_name, oid, 'USAGE, SELECT, UPDATE'),
  relname || ': sequence closed to ' || role_name)
from api_relations
cross join (values ('anon'), ('authenticated'), ('service_role')) roles(role_name)
where relkind = 'S';

select is_empty($$
  select r.relname from api_relations r
  cross join lateral aclexplode(coalesce(r.relacl,
    acldefault(case when r.relkind = 'S' then 's'::"char" else 'r'::"char" end, r.relowner))) a
  where a.grantee = 0
  union all
  select r.relname from api_relations r join pg_attribute p on p.attrelid = r.oid
  cross join lateral aclexplode(p.attacl) a where a.grantee = 0
$$, 'no PUBLIC grants on application relations or columns');

select is((select count(*)::int from cron.job where jobname in (
  'luzverde-daily-maintenance', 'luzverde-email-deliveries', 'luzverde-feedback-dispatch'
)), 3, 'all three jobs installed');

select ok(not active, jobname || ': requires explicit activation')
from cron.job where jobname in (
  'luzverde-daily-maintenance', 'luzverde-email-deliveries', 'luzverde-feedback-dispatch'
);

select * from finish();
rollback;

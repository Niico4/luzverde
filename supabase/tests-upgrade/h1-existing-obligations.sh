#!/bin/sh
set -eu

# Scratch database only; never reset the working local database.
container=supabase_db_luzverde
database="luzverde_h1_upgrade_$$_$(date +%s)"
docker exec "$container" createdb -U supabase_admin -T template0 "$database"
trap 'docker exec "$container" dropdb -U supabase_admin "$database"' EXIT

psql_test() {
  docker exec -i "$container" psql -Xq -v ON_ERROR_STOP=1 -U supabase_admin -d "$database" "$@"
}

psql_test <<'SQL'
create schema auth;
create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb,
  raw_app_meta_data jsonb, email_confirmed_at timestamptz);
create table auth.identities (user_id uuid, provider text);
create table auth.sessions (id uuid primary key, user_id uuid, not_after timestamptz);
create schema cron;
create table cron.job (jobid bigint, jobname text, active boolean);
create function cron.alter_job(job_id bigint default null, command text default null,
  active boolean default null, schedule text default null)
  returns void language sql as $$ select $$;
create function auth.uid() returns uuid language sql stable as $$
  select coalesce(nullif(current_setting('request.jwt.claim.sub', true), ''),
    nullif(current_setting('request.jwt.claims', true),'')::jsonb->>'sub')::uuid
$$;
create function auth.jwt() returns jsonb language sql stable as $$
  select coalesce(nullif(current_setting('request.jwt.claims', true),'')::jsonb,'{}'::jsonb)
$$;
create schema if not exists extensions;
create extension if not exists pgtap with schema extensions;
grant usage on schema extensions to authenticated;
create schema net;
create table net._http_response (
  id bigint primary key, status_code integer, timed_out boolean, error_msg text
);
create schema vault;
create table vault.decrypted_secrets (name text, decrypted_secret text);
SQL

for migration in supabase/migrations/*.sql; do
  case "$migration" in
    *20261227120000_*) break ;;
    *20261210062155_*|*20261214200000_*) continue ;;
    *20261214181321_*)
      { sed -n '1,156p' "$migration"; printf 'commit;\n'; } | psql_test --file=-
      continue ;;
  esac
  psql_test --single-transaction --file=- < "$migration"
done

if [ "${1:-}" = feedback-baseline ]; then
  psql_test <<'SQL'
insert into cron.job values (1,'luzverde-feedback-dispatch',false);
SQL
  echo 'Feedback on historical migrations, isolated without backlog:'
  psql_test --file=- < supabase/tests/12_feedback.test.sql

  psql_test <<'SQL'
insert into auth.users values
  ('00000000-0000-4000-8000-000000000001','h1-feedback-backlog@example.test',
  '{"legal":{"adult":true,"accepted":true,"authorized":true,"terms":"1","privacy":"1"}}','{}',null);
insert into public.feedback_reports(user_id,request_id,type,description,area,
  created_at,next_sync_at)
select '00000000-0000-4000-8000-000000000001',gen_random_uuid(),'bug',
  'Historical pending feedback', 'settings', now()-interval '10 days',
  now()-interval '10 days'
from generate_series(1,15);
SQL
  echo 'Feedback on historical migrations, isolated with 15 older pending reports (expected failure):'
  if psql_test --file=- < supabase/tests/12_feedback.test.sql; then
    echo 'Unexpected: feedback test passed despite older backlog'
    exit 1
  fi
  psql_test <<'SQL'
create extension if not exists dblink with schema extensions;
insert into public.feedback_reports(user_id,request_id,type,description,area)
values ('00000000-0000-4000-8000-000000000001',gen_random_uuid(),'bug',
  'Concurrent target feedback','settings');
select id as target from public.feedback_reports
where description='Concurrent target feedback' \gset
select extensions.dblink_connect('baseline_a',
  'user=postgres dbname='||current_database()||' application_name=baseline_a');
select extensions.dblink_exec('baseline_a','begin');
select 1/(case when exists (select from extensions.dblink('baseline_a',
  format('select report_id from public.reserve_feedback_reports(10) where report_id=%L',
    :'target')) as t(report_id uuid))
  then 0 else 1 end) as first_worker_missed_target;
select extensions.dblink_exec('baseline_a','rollback');
select extensions.dblink_disconnect('baseline_a');
SQL
  echo 'Historical concurrent first-worker reservation also misses the target'
  echo 'Historical Feedback test failure reproduced without any H1 migrations'
  exit 0
fi

psql_test <<'SQL'
insert into auth.users values
  ('00000000-0000-4000-8000-000000000001','h1-upgrade@example.test',
  '{"legal":{"adult":true,"accepted":true,"authorized":true,"terms":"1","privacy":"1"}}','{}',null);
insert into public.credits(user_id,title,principal_amount,interest_rate,rate_type,
  installment_count,start_date,first_due_date,request_id)
values ('00000000-0000-4000-8000-000000000001','Existing credit',100,0,'PERIODIC',
  2,current_date,current_date+10,gen_random_uuid());
insert into public.simple_accounts(user_id,title,type,initial_amount,remaining_balance,
  initial_due_date,due_date,request_id)
values ('00000000-0000-4000-8000-000000000001','Existing account','ACCOUNT_PAYABLE',
  100,100,current_date+10,current_date+10,gen_random_uuid());
SQL

psql_test --single-transaction --file=- < supabase/migrations/20261227120000_obligation_edit_revisions.sql
psql_test --single-transaction --file=- < supabase/migrations/20261227130000_require_account_reschedule_revision.sql

psql_test <<'SQL'
do $$
begin
  if not exists (select from public.credits_decimal
    where title='Existing credit' and edit_revision='1') then
    raise exception 'existing credit missing revision after migration';
  end if;
  if not exists (select from public.simple_accounts_decimal
    where title='Existing account' and edit_revision='1') then
    raise exception 'existing account missing revision after migration';
  end if;
  update public.credits set title='Existing credit changed' where title='Existing credit';
  update public.simple_accounts set due_date=due_date+1 where title='Existing account';
  if not exists (select from public.credits_decimal
    where title='Existing credit changed' and edit_revision='2') then
    raise exception 'existing credit revision did not advance on edit';
  end if;
  if not exists (select from public.simple_accounts_decimal
    where title='Existing account' and edit_revision='2') then
    raise exception 'existing account revision did not advance on reschedule';
  end if;
  if to_regprocedure('public.reschedule_simple_account(uuid,date,text,uuid)') is not null then
    raise exception 'old reprogramming signature remains callable';
  end if;
end;
$$;
SQL
echo 'H1 migration preserved existing obligations and initialized revisions'

#!/bin/sh
set -eu

# Never reset or seed the working database. The scratch database shares only
# the local PostgreSQL cluster roles and is dropped even when an assertion fails.
container=supabase_db_luzverde
database="luzverde_upgrade_$$_$(date +%s)"
docker exec "$container" createdb -U supabase_admin -T template0 "$database"
trap 'docker exec "$container" dropdb -U supabase_admin "$database"' EXIT

psql_test() {
  docker exec -i "$container" psql -Xq -v ON_ERROR_STOP=1 -U supabase_admin -d "$database" "$@"
}

psql_test <<'SQL'
create schema auth;
create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb);
create function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;
SQL

for migration in supabase/migrations/*.sql; do
  case "$migration" in *20261207001400_*) break ;; esac
  psql_test --single-transaction --file=- < "$migration"
done

psql_test <<'SQL'
insert into auth.users values ('00000000-0000-4000-8000-000000000001', 'upgrade@example.test', '{}');
set request.jwt.claim.sub = '00000000-0000-4000-8000-000000000001';
create table public.upgrade_fixture (root uuid, child uuid);
insert into public.upgrade_fixture(root) select public.create_income(
  'Serie antes de M14', null, null, 100.49, '2024-01-31', true, 'MONTHLY'
);
select public.generate_recurring_incomes('2024-02-29', 0);
update public.upgrade_fixture set child = (
  select id from public.incomes where parent_recurring_id = upgrade_fixture.root
);
select public.update_income(child, 'Ocurrencia editada', null, null, 100.49, '2024-08-15', true, 'MONTHLY')
from public.upgrade_fixture;
select public.update_income(root, 'Raíz editada', null, null, 100.49, '2024-07-20', true, 'MONTHLY')
from public.upgrade_fixture;
SQL

psql_test --single-transaction --file=- < supabase/migrations/20261207001400_financial_closure.sql

psql_test <<'SQL'
set request.jwt.claim.sub = '00000000-0000-4000-8000-000000000001';
do $$
declare
  v_fixture public.upgrade_fixture%rowtype;
  v_new_root uuid;
  v_generated integer;
begin
  select * into strict v_fixture from public.upgrade_fixture;
  if not exists (select 1 from public.incomes where id = v_fixture.root
      and recurrence_anchor = date '2024-01-31' and scheduled_date = date '2024-07-20'
      and generated_period is null and amount = 100.49) then
    raise exception 'M14 did not preserve the old root and its separate anchor';
  end if;
  if not exists (select 1 from public.incomes where id = v_fixture.child
      and generated_period = date '2024-02-29' and scheduled_date = date '2024-08-15') then
    raise exception 'M14 did not preserve the existing edited occurrence';
  end if;
  v_generated := public.generate_recurring_incomes('2024-03-31', 0);
  if v_generated <> 1
      or not exists (select 1 from public.incomes where parent_recurring_id = v_fixture.root
        and generated_period = date '2024-03-31') then
    raise exception 'M14 skipped March or regenerated February';
  end if;
  v_new_root := public.create_income('Serie después de M14', null, null, 100, '2024-01-31', true, 'MONTHLY');
  if not exists (select 1 from public.incomes where id = v_new_root
      and recurrence_anchor = date '2024-01-31' and generated_period is null) then
    raise exception 'M14 did not install the replacement anchor trigger';
  end if;
end;
$$;
SQL

echo 'M13 → M14 passed with existing recurring rows'

#!/bin/sh
set -eu

# The supplied local stack must be disposable and initialized immediately before
# the known-credit migration. This rehearsal commits synthetic rows to that stack.
workdir=${1:?Provide the workdir of a disposable lvcredit stack}
project=$(sed -n 's/^[[:space:]]*"project_id": "\(lvcredit[a-z0-9]*\)",.*/\1/p' "$workdir/supabase/config.jsonc")
[ -n "$project" ] || { echo 'Expected an isolated lvcredit project' >&2; exit 1; }
container="supabase_db_$project"
migration=20261213184209_known_credit_installments.sql
version=${migration%%_*}

query() {
  docker exec -i "$container" psql -XqAt -v ON_ERROR_STOP=1 -U supabase_admin -d postgres "$@"
}

[ "$(query -c 'select max(version) from supabase_migrations.schema_migrations')" = 20261212225632 ]
fixture=$(query -c 'select gen_random_uuid()')
query -v fixture="$fixture" <<'SQL' >/dev/null
begin;
select gen_random_uuid() as owner, gen_random_uuid() as sid \gset
insert into auth.users(id,email,raw_user_meta_data)
values (:'owner', :'owner'||'@credit-upgrade.test', '{}');
insert into auth.sessions(id,user_id) values (:'sid',:'owner');
set local role authenticated;
select set_config('request.jwt.claims',json_build_object(
  'role','authenticated','sub',:'owner','session_id',:'sid')::text,true);
select public.create_credit('Legacy credit',null,null,null,5000000,24,'EA',12,
  public.current_business_date()-120,public.current_business_date()-90,
  3,public.current_business_date()-1,:'fixture');
commit;
SQL

snapshot() {
  query -v fixture="$fixture" <<'SQL'
select md5(jsonb_build_array(
  to_jsonb(c) - 'mode' - 'known_installment_amount',
  (select jsonb_agg(i order by i.installment_number) from public.installments i where i.credit_id=c.id),
  (select jsonb_agg(p order by p.id) from public.payments p
    join public.installments i on i.id=p.installment_id where i.credit_id=c.id),
  (select jsonb_agg(r order by r.request_id) from public.financial_requests r where r.user_id=c.user_id)
)::text)
from public.credits c where c.request_id=:'fixture';
SQL
}

before=$(snapshot)
[ -n "$before" ]
cp "supabase/migrations/$migration" "$workdir/supabase/migrations/"
supabase --workdir "$workdir" migration up
[ "$(query -c 'select max(version) from supabase_migrations.schema_migrations')" = "$version" ]
[ "$(snapshot)" = "$before" ]
mode=$(query -v fixture="$fixture" <<'SQL'
select mode from public.credits where request_id=:'fixture' and known_installment_amount is null;
SQL
)
[ "$mode" = CALCULATED ]

replayed=$(query -v fixture="$fixture" <<'SQL'
begin;
select c.id as credit_id, c.user_id as owner, s.id as sid, c.start_date,
  c.first_due_date, max(p.business_date) as paid_on
from public.credits c join auth.sessions s on s.user_id=c.user_id
join public.installments i on i.credit_id=c.id join public.payments p on p.installment_id=i.id
where c.request_id=:'fixture'
group by c.id, s.id \gset
set local role authenticated;
select set_config('request.jwt.claims',json_build_object(
  'role','authenticated','sub',:'owner','session_id',:'sid')::text,true) \gset
select public.create_credit('Legacy credit',null,null,null,5000000,24,'EA',12,
  :'start_date',:'first_due_date',3,:'paid_on',:'fixture') = :'credit_id'::uuid;
rollback;
SQL
)
[ "$replayed" = t ]
echo 'Known credit upgrade preserves legacy terms, installments, payments and idempotency receipts'

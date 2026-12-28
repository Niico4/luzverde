create function public.get_simple_account_detail_snapshot(
  p_account_id uuid,
  p_payments_page integer default 1,
  p_reschedules_page integer default 1,
  p_movement_id uuid default null
)
returns jsonb
language sql stable security invoker set search_path = public, pg_temp
as $$
  with account as materialized (
    select * from public.simple_accounts_decimal
    where id = p_account_id and user_id = auth.uid()
  ),
  payment_total as (
    select count(*)::integer as total
    from public.payments_decimal p join account a on a.id = p.simple_account_id
  ),
  reschedule_total as (
    select count(*)::integer as total
    from public.rescheduling_records r join account a on a.id = r.simple_account_id
  ),
  target as (
    select p.id, p.business_date, p.recorded_at
    from public.payments_decimal p join account a on a.id = p.simple_account_id
    where p.id = p_movement_id
  ),
  newer as (
    select count(*)::integer as total
    from public.payments_decimal p join target t on
      p.business_date > t.business_date
      or (p.business_date = t.business_date and p.recorded_at > t.recorded_at)
      or (p.business_date = t.business_date and p.recorded_at = t.recorded_at and p.id > t.id)
    where p.simple_account_id = p_account_id
  ),
  requested as (
    select
      coalesce((select newer.total / 25 + 1 from newer cross join target), 
        least(greatest(coalesce(p_payments_page, 1), 1), 85899345)) as payment_page,
      least(greatest(coalesce(p_reschedules_page, 1), 1), 85899345) as reschedule_page
  ),
  pages as (
    select
      case when requested.payment_page > 1
          and payment_total.total <= (requested.payment_page - 1) * 25
        then 1 else requested.payment_page end as payment_page,
      case when requested.reschedule_page > 1
          and reschedule_total.total <= (requested.reschedule_page - 1) * 25
        then 1 else requested.reschedule_page end as reschedule_page,
      payment_total.total as payment_count,
      reschedule_total.total as reschedule_count
    from requested cross join payment_total cross join reschedule_total
  )
  select jsonb_build_object(
    'account', to_jsonb(a),
    'payments', jsonb_build_object(
      'rows', coalesce((
        select jsonb_agg(to_jsonb(p) order by p.business_date desc, p.recorded_at desc, p.id desc)
        from (
          select * from public.payments_decimal p
          where p.simple_account_id = a.id
          order by business_date desc, recorded_at desc, id desc
          limit 25 offset (pages.payment_page - 1) * 25
        ) p
      ), '[]'::jsonb),
      'page', pages.payment_page,
      'total', pages.payment_count
    ),
    'reschedules', jsonb_build_object(
      'rows', coalesce((
        select jsonb_agg(to_jsonb(r) order by r.created_at desc, r.id desc)
        from (
          select * from public.rescheduling_records r
          where r.simple_account_id = a.id
          order by created_at desc, id desc
          limit 25 offset (pages.reschedule_page - 1) * 25
        ) r
      ), '[]'::jsonb),
      'page', pages.reschedule_page,
      'total', pages.reschedule_count
    )
  )
  from account a cross join pages;
$$;

revoke all on function public.get_simple_account_detail_snapshot(uuid, integer, integer, uuid)
  from public, anon, authenticated, service_role;
grant execute on function public.get_simple_account_detail_snapshot(uuid, integer, integer, uuid)
  to authenticated;

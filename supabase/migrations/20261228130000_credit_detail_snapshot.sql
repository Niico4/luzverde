create function public.get_credit_detail_snapshot(p_credit_id uuid)
returns jsonb
language sql stable security invoker set search_path = public, pg_temp
as $$
  select jsonb_build_object(
    'credit', to_jsonb(c),
    'installments', coalesce((
      select jsonb_agg(to_jsonb(i) order by i.installment_number)
      from public.installments_decimal i
      where i.credit_id = c.id
    ), '[]'::jsonb),
    'settlement_quote', (
      select to_jsonb(q)
      from public.get_credit_settlement_quote(c.id) q
    ),
    'payments', coalesce((
      select jsonb_agg(to_jsonb(p) order by p.business_date desc, p.recorded_at desc, p.id desc)
      from public.payments_decimal p
      where p.credit_id = c.id
        or p.installment_id in (
          select i.id from public.installments i where i.credit_id = c.id
        )
    ), '[]'::jsonb)
  )
  from public.credits_decimal c
  where c.id = p_credit_id and c.user_id = auth.uid();
$$;

revoke all on function public.get_credit_detail_snapshot(uuid)
  from public, anon, authenticated, service_role;
grant execute on function public.get_credit_detail_snapshot(uuid) to authenticated;

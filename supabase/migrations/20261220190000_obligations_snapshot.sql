create function public.get_obligations_snapshot()
returns jsonb
language sql stable security invoker set search_path = public, pg_temp
as $$
  with credits as (
    select id, category_id, title, creditor_name, installment_count, state, created_at
    from public.credits_decimal
  ),
  accounts as (
    select id, category_id, title, counterparty_name, type, initial_amount,
      remaining_balance, due_date, state
    from public.simple_accounts_decimal
  ),
  category_ids as (
    select category_id from credits where category_id is not null
    union
    select category_id from accounts where category_id is not null
  ),
  categories as (
    select c.id, c.name from public.categories c join category_ids ids on ids.category_id = c.id
  ),
  installments as (
    select id, credit_id, installment_number, due_date, total_amount, state
    from public.installments_decimal
  )
  select jsonb_build_object(
    'today', public.current_business_date(),
    'categories', coalesce((select jsonb_agg(c order by c.id) from categories c), '[]'),
    'credits', coalesce((select jsonb_agg(to_jsonb(c) - 'created_at' order by c.created_at desc, c.id)
      from credits c), '[]'),
    'accounts', coalesce((select jsonb_agg(a order by a.due_date, a.id) from accounts a), '[]'),
    'installments', coalesce((select jsonb_agg(i order by i.due_date, i.id) from installments i), '[]')
  );
$$;

revoke all on function public.get_obligations_snapshot() from public, anon, authenticated, service_role;
grant execute on function public.get_obligations_snapshot() to authenticated;

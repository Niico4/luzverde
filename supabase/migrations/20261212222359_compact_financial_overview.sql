begin;

create function public.get_finance_overview_snapshot()
returns jsonb
language sql stable security invoker set search_path = public, pg_temp
as $$
  with credits as (
    select c.id, c.title, c.creditor_name, c.installment_count, c.state,
      case when cat.id is not null then jsonb_build_object('name', cat.name) end as category
    from public.credits_decimal c
    left join public.categories cat on cat.id = c.category_id
  ),
  installments as (
    select id, credit_id, installment_number, due_date, total_amount, state
    from public.installments_decimal
  ),
  accounts as (
    select a.id, a.title, a.counterparty_name, a.type, a.remaining_balance, a.due_date, a.state,
      case when cat.id is not null then jsonb_build_object('name', cat.name) end as category
    from public.simple_accounts_decimal a
    left join public.categories cat on cat.id = a.category_id
  ),
  incomes as (
    select id, title, amount, scheduled_date, received_business_date, state
    from public.incomes_decimal
  ),
  payments as (
    select p.id, p.amount, p.business_date, p.simple_account_id,
      coalesce(p.credit_id, i.credit_id) as credit_id,
      a.type as account_type, a.title as account_title, c.title as credit_title
    from public.payments_decimal p
    left join public.simple_accounts a on a.id = p.simple_account_id
    left join public.installments i on i.id = p.installment_id
    left join public.credits c on c.id = coalesce(p.credit_id, i.credit_id)
  )
  select jsonb_build_object(
    'today', public.current_business_date(),
    'credits', coalesce((select jsonb_agg(c order by c.id) from credits c), '[]'),
    'installments', coalesce((select jsonb_agg(i order by i.due_date, i.id) from installments i), '[]'),
    'accounts', coalesce((select jsonb_agg(a order by a.due_date, a.id) from accounts a), '[]'),
    'incomes', coalesce((select jsonb_agg(i order by i.scheduled_date desc, i.id) from incomes i), '[]'),
    'payments', coalesce((select jsonb_agg(p order by p.business_date desc, p.id) from payments p), '[]')
  );
$$;

revoke execute on function public.get_finance_overview_snapshot()
  from public, anon, authenticated, service_role;
grant execute on function public.get_finance_overview_snapshot() to authenticated;

commit;

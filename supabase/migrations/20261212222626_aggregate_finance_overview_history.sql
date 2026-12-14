begin;

create or replace function public.get_finance_overview_snapshot()
returns jsonb
language sql stable security invoker set search_path = public, pg_temp
as $$
  with bounds as (
    select today, date_trunc('week', today::timestamp)::date as monday,
      date_trunc('month', today::timestamp)::date as month_start
    from (select public.current_business_date() as today) as business
  ),
  credits as (
    select c.id, c.title, c.creditor_name, c.installment_count, c.state,
      case when cat.id is not null then jsonb_build_object('name', cat.name) end as category
    from public.credits_decimal c
    left join public.categories cat on cat.id = c.category_id
    where c.state = 'active'
  ),
  installments as (
    select i.id, i.credit_id, i.installment_number, i.due_date, i.total_amount, i.state
    from public.installments_decimal i
    join credits c on c.id = i.credit_id
    where i.state in ('pending', 'overdue')
  ),
  accounts as (
    select a.id, a.title, a.counterparty_name, a.type, a.remaining_balance, a.due_date, a.state,
      case when cat.id is not null then jsonb_build_object('name', cat.name) end as category
    from public.simple_accounts_decimal a
    left join public.categories cat on cat.id = a.category_id
    where a.state <> 'paid' and a.remaining_balance::numeric > 0
  ),
  incomes as (
    select i.id, i.title, i.amount, i.scheduled_date, i.received_business_date, i.state
    from public.incomes_decimal i
    cross join bounds b
    -- Keep the five displayed weeks, the pending month, and the projection.
    where (case when i.state = 'received' then coalesce(i.received_business_date, i.scheduled_date)
                else i.scheduled_date end) between b.monday - 14 and b.monday + 20
       or (i.state = 'pending' and (
         (i.scheduled_date >= b.month_start and i.scheduled_date < (b.month_start + interval '1 month')::date)
         or i.scheduled_date between b.today + 1 and b.today + 28
       ))
  ),
  payments as (
    select p.id, p.amount, p.business_date, p.simple_account_id,
      coalesce(p.credit_id, i.credit_id) as credit_id,
      a.type as account_type, a.title as account_title, c.title as credit_title
    from public.payments_decimal p
    left join public.simple_accounts a on a.id = p.simple_account_id
    left join public.installments i on i.id = p.installment_id
    left join public.credits c on c.id = coalesce(p.credit_id, i.credit_id)
    cross join bounds b
    where p.business_date between b.monday - 14 and b.monday + 20
  ),
  registered_incomes as (
    select coalesce(sum(i.amount), 0) as amount
    from public.incomes i cross join bounds b
    where i.state = 'received'
      and coalesce(i.received_business_date, i.scheduled_date) <= b.today
  ),
  registered_payments as (
    select
      coalesce(sum(p.amount) filter (where a.type = 'ACCOUNT_RECEIVABLE'), 0) as collected,
      coalesce(sum(p.amount) filter (where a.type is null or a.type = 'ACCOUNT_PAYABLE'), 0) as paid
    from public.payments p
    left join public.simple_accounts a on a.id = p.simple_account_id
    cross join bounds b
    where p.business_date <= b.today
  )
  select jsonb_build_object(
    'today', (select today from bounds),
    'registered', (select jsonb_build_object(
      'inflow', (i.amount + p.collected)::text,
      'outflow', p.paid::text
    ) from registered_incomes i cross join registered_payments p),
    'credits', coalesce((select jsonb_agg(c order by c.id) from credits c), '[]'),
    'installments', coalesce((select jsonb_agg(i order by i.due_date, i.id) from installments i), '[]'),
    'accounts', coalesce((select jsonb_agg(a order by a.due_date, a.id) from accounts a), '[]'),
    'incomes', coalesce((select jsonb_agg(i order by i.scheduled_date desc, i.id) from incomes i), '[]'),
    'payments', coalesce((select jsonb_agg(p order by p.business_date desc, p.id) from payments p), '[]')
  );
$$;

commit;

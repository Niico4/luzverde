create or replace function public.get_agenda_week_snapshot(
  p_week_start date
)
returns jsonb
language plpgsql
stable
security invoker
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null then
    raise exception using
      errcode = '42501',
      message = 'Sesión no válida.';
  end if;

  if p_week_start is null
    or not isfinite(p_week_start)
    or extract(isodow from p_week_start) <> 1
    or p_week_start < date_trunc('week', timestamp '1001-01-01')::date
    or p_week_start > date_trunc('week', timestamp '9998-12-31')::date
  then
    raise exception using
      errcode = '22023',
      message = 'Semana no válida.';
  end if;

  return (
    with week_payments as (
      select p.*
      from public.payments_decimal p
      where p.business_date >= p_week_start
        and p.business_date < p_week_start + 7
    ),

    installment_ids as (
      select i.id
      from public.installments i
      where i.due_date >= p_week_start
        and i.due_date < p_week_start + 7

      union

      select p.installment_id
      from week_payments p
      where p.installment_id is not null
    ),

    week_installments as (
      select i.*
      from public.installments_decimal i
      join installment_ids ids on ids.id = i.id
    ),

    account_ids as (
      select a.id
      from public.simple_accounts a
      where a.due_date >= p_week_start
        and a.due_date < p_week_start + 7

      union

      select p.simple_account_id
      from week_payments p
      where p.simple_account_id is not null
    ),

    week_accounts as (
      select a.*
      from public.simple_accounts_decimal a
      join account_ids ids on ids.id = a.id
    ),

    credit_ids as (
      select i.credit_id
      from week_installments i

      union

      select p.credit_id
      from week_payments p
      where p.credit_id is not null
    ),

    week_credits as (
      select c.*
      from public.credits_decimal c
      join credit_ids ids on ids.credit_id = c.id
    ),

    week_incomes as (
      select i.*
      from public.incomes_decimal i
      where (
        i.state = 'received'
        and i.received_business_date >= p_week_start
        and i.received_business_date < p_week_start + 7
      )
      or (
        (
          i.state is distinct from 'received'
          or i.received_business_date is null
        )
        and i.scheduled_date >= p_week_start
        and i.scheduled_date < p_week_start + 7
      )
    ),

    category_ids as (
      select c.category_id from week_credits c
      union
      select a.category_id from week_accounts a
      union
      select i.category_id from week_incomes i
    )

    select jsonb_build_object(
      'today', public.current_business_date(),

      'categories', coalesce((
        select jsonb_agg(c)
        from public.categories c
        join category_ids ids on ids.category_id = c.id
      ), '[]'::jsonb),

      'credits', coalesce((
        select jsonb_agg(c order by c.created_at desc, c.id)
        from week_credits c
      ), '[]'::jsonb),

      'installments', coalesce((
        select jsonb_agg(i order by i.due_date, i.id)
        from week_installments i
      ), '[]'::jsonb),

      'accounts', coalesce((
        select jsonb_agg(a order by a.due_date, a.id)
        from week_accounts a
      ), '[]'::jsonb),

      'incomes', coalesce((
        select jsonb_agg(i order by i.scheduled_date desc, i.id)
        from week_incomes i
      ), '[]'::jsonb),

      'payments', coalesce((
        select jsonb_agg(p order by p.business_date desc, p.id)
        from week_payments p
      ), '[]'::jsonb)
    )
  );
end;
$$;

revoke all on function public.get_agenda_week_snapshot(date)
from public, anon, authenticated, service_role;

grant execute on function public.get_agenda_week_snapshot(date)
to authenticated;
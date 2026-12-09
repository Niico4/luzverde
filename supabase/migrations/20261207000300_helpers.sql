-- Shared financial helpers. All monetary arithmetic uses NUMERIC and rounds
-- half-up to 2 decimals, matching the TypeScript Decimal.js mirror.

create or replace function public.current_business_date()
returns date
language sql
stable
as $$
  select (now() at time zone 'America/Bogota')::date;
$$;

create or replace function public.add_months(p_date date, p_months integer)
returns date
language plpgsql
immutable
as $$
declare
  v_target date;
  v_last_day integer;
  v_day integer;
begin
  v_target := date_trunc('month', p_date)::date + make_interval(months => p_months);
  v_last_day := extract(
    day from (v_target + interval '1 month' - interval '1 day')
  )::integer;
  v_day := least(extract(day from p_date)::integer, v_last_day);
  return (v_target + make_interval(days => v_day - 1))::date;
end;
$$;

-- Calendar semi-monthly recurrence: 15th and last day of each month.
create or replace function public.next_occurrence(
  p_from date,
  p_frequency public.recurring_frequency
)
returns date
language plpgsql
immutable
as $$
declare
  v_last_day integer;
  v_day integer;
begin
  if p_frequency = 'WEEKLY' then
    return p_from + 7;
  elsif p_frequency = 'MONTHLY' then
    return public.add_months(p_from, 1);
  end if;

  v_day := extract(day from p_from)::integer;
  v_last_day := extract(
    day from (date_trunc('month', p_from) + interval '1 month' - interval '1 day')
  )::integer;

  if v_day < 15 then
    return (date_trunc('month', p_from) + interval '14 days')::date;
  elsif v_day < v_last_day then
    return (date_trunc('month', p_from) + interval '1 month' - interval '1 day')::date;
  else
    return (date_trunc('month', p_from) + interval '1 month' + interval '14 days')::date;
  end if;
end;
$$;

-- Fixed-payment amortization plan. If the rate is EA (effective annual), it is
-- converted to an equivalent monthly rate. Rounding adjustments land on the
-- last installment so the final principal balance is exactly zero.
create or replace function public.build_amortization_plan(
  p_principal numeric,
  p_rate_percent numeric,
  p_rate_type public.rate_type,
  p_installments integer,
  p_first_due_date date
)
returns table (
  installment_number integer,
  due_date date,
  principal_amount numeric,
  interest_amount numeric,
  total_amount numeric,
  remaining_balance numeric
)
language plpgsql
immutable
as $$
declare
  v_period_rate numeric;
  v_payment numeric;
  v_balance numeric := p_principal;
  v_interest numeric;
  v_principal numeric;
  v_total numeric;
  v_i integer;
begin
  if p_principal <= 0 then
    raise exception 'INVALID_PRINCIPAL';
  end if;
  if p_installments < 1 or p_installments > 360 then
    raise exception 'INVALID_INSTALLMENT_COUNT';
  end if;
  if p_rate_percent < 0 then
    raise exception 'INVALID_RATE';
  end if;

  v_period_rate := case
    when p_rate_type = 'EA' then power(1 + (p_rate_percent / 100.0), 1.0 / 12.0) - 1
    else p_rate_percent / 100.0
  end;

  if v_period_rate = 0 then
    v_payment := round(p_principal / p_installments, 2);
  else
    v_payment := round(
      p_principal * v_period_rate / (1 - power(1 + v_period_rate, -p_installments)),
      2
    );
  end if;

  for v_i in 1..p_installments loop
    if v_i = p_installments then
      v_principal := v_balance;
      v_interest := round(v_balance * v_period_rate, 2);
    else
      v_interest := round(v_balance * v_period_rate, 2);
      v_principal := round(v_payment - v_interest, 2);
      if v_principal <= 0 then
        raise exception 'INVALID_AMORTIZATION_PLAN';
      end if;
      if v_principal > v_balance then
        v_principal := v_balance;
      end if;
    end if;

    v_total := v_principal + v_interest;
    v_balance := round(v_balance - v_principal, 2);
    if v_balance < 0 then
      v_balance := 0;
    end if;

    installment_number := v_i;
    due_date := public.add_months(p_first_due_date, v_i - 1);
    principal_amount := v_principal;
    interest_amount := v_interest;
    total_amount := v_total;
    remaining_balance := v_balance;
    return next;
  end loop;

  if v_balance <> 0 then
    raise exception 'INVALID_AMORTIZATION_FINAL_BALANCE';
  end if;
end;
$$;

create or replace function public.require_user_id()
returns uuid
language plpgsql
stable
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception 'AUTH_REQUIRED' using errcode = '42501';
  end if;
  return v_user_id;
end;
$$;

create or replace function public.assert_category(
  p_user_id uuid,
  p_category_id uuid,
  p_scope public.entity_scope
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if p_category_id is null then
    return;
  end if;

  if not exists (
    select 1
    from public.categories c
    where c.id = p_category_id
      and c.entity_scope = p_scope
      and (c.user_id = p_user_id or (c.is_system and c.user_id is null))
  ) then
    raise exception 'INVALID_CATEGORY';
  end if;
end;
$$;

create or replace function public.record_financial_event(
  p_user_id uuid,
  p_event_type public.financial_event_type,
  p_entity_type text,
  p_entity_id uuid,
  p_details jsonb default '{}'::jsonb
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.financial_events (user_id, event_type, entity_type, entity_id, details)
  values (p_user_id, p_event_type, p_entity_type, p_entity_id, coalesce(p_details, '{}'::jsonb));
end;
$$;

revoke all on function public.record_financial_event(uuid, public.financial_event_type, text, uuid, jsonb)
  from public, anon, authenticated;
grant execute on function public.record_financial_event(uuid, public.financial_event_type, text, uuid, jsonb)
  to service_role;

revoke all on function public.assert_category(uuid, uuid, public.entity_scope)
  from public, anon, authenticated;
grant execute on function public.assert_category(uuid, uuid, public.entity_scope)
  to service_role;

grant execute on function public.current_business_date() to authenticated, service_role;
grant execute on function public.add_months(date, integer) to authenticated, service_role;
grant execute on function public.next_occurrence(date, public.recurring_frequency) to authenticated, service_role;
grant execute on function public.build_amortization_plan(numeric, numeric, public.rate_type, integer, date)
  to authenticated, service_role;
grant execute on function public.require_user_id() to authenticated, service_role;

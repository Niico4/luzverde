-- Validate historical rows without changing financial data. Abort if reconciliation is needed.
alter table public.credits validate constraint credits_finite_amounts;
alter table public.installments validate constraint installments_finite_positive_amounts;
alter table public.simple_accounts validate constraint accounts_finite_amounts;
alter table public.payments validate constraint payments_finite_amount;
alter table public.incomes validate constraint incomes_finite_amount;

drop trigger incomes_recurrence_date on public.incomes;
drop function public.set_income_recurrence_date();

alter table public.incomes rename column recurrence_date to generated_period;
alter table public.incomes add column recurrence_anchor date;
drop index public.incomes_series_date_unique;
update public.incomes i
set generated_period = (e.details->>'scheduled_date')::date
from public.financial_events e
where i.parent_recurring_id is not null and e.user_id = i.user_id and e.entity_id = i.id
  and e.event_type = 'INCOME_GENERATED' and e.details ? 'scheduled_date';
create unique index incomes_series_date_unique on public.incomes(parent_recurring_id, generated_period)
  where parent_recurring_id is not null;

update public.incomes i
set recurrence_anchor = coalesce(
  (select (e.details->>'scheduled_date')::date from public.financial_events e
    where e.user_id = i.user_id and e.entity_id = i.id and e.event_type = 'INCOME_CREATED'
    order by e.created_at limit 1),
  i.generated_period, i.scheduled_date),
  generated_period = null, generated_through = null
where i.is_recurring and i.parent_recurring_id is null;

create function public.set_income_recurrence_anchor()
returns trigger language plpgsql set search_path = public, pg_temp as $$
begin
  if new.is_recurring and new.parent_recurring_id is null then
    new.recurrence_anchor := new.scheduled_date;
  end if;
  return new;
end;
$$;
create trigger incomes_recurrence_anchor before insert on public.incomes
  for each row execute function public.set_income_recurrence_anchor();

create index financial_events_generated_period_idx
  on public.financial_events (user_id, (details->>'parent_recurring_id'), (details->>'scheduled_date'))
  where event_type = 'INCOME_GENERATED';

create function public.end_income_recurrence(p_income_id uuid)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_user uuid := public.require_user_id();
  v_income public.incomes%rowtype;
begin
  select * into v_income from public.incomes where id = p_income_id and user_id = v_user for update;
  if not found then raise exception 'INCOME_NOT_FOUND'; end if;
  if v_income.recurrence_ended_at is not null then return; end if;
  if not v_income.is_recurring or v_income.parent_recurring_id is not null then
    raise exception 'INCOME_NOT_RECURRING_ROOT';
  end if;

  delete from public.incomes where parent_recurring_id = p_income_id and user_id = v_user
    and state = 'pending' and scheduled_date >= public.current_business_date();
  update public.incomes set parent_recurring_id = null, is_recurring = false, recurring_frequency = null
    where parent_recurring_id = p_income_id and user_id = v_user;
  update public.incomes set is_recurring = false, recurring_frequency = null, recurrence_ended_at = now()
    where id = p_income_id;
  perform public.record_financial_event(v_user, 'INCOME_UPDATED', 'income', p_income_id,
    jsonb_build_object('recurrence_ended', true));
end;
$$;
revoke all on function public.end_income_recurrence(uuid) from public, anon, authenticated;
grant execute on function public.end_income_recurrence(uuid) to authenticated;

create or replace function public.delete_income(p_income_id uuid, p_confirm_received boolean default false)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_user uuid := public.require_user_id();
  v_income public.incomes%rowtype;
begin
  select * into v_income from public.incomes where id = p_income_id and user_id = v_user for update;
  if not found then raise exception 'INCOME_NOT_FOUND'; end if;
  if v_income.is_recurring and v_income.parent_recurring_id is null then
    raise exception 'END_INCOME_RECURRENCE_FIRST';
  end if;
  if v_income.state = 'received' and p_confirm_received is distinct from true then
    raise exception 'RECEIVED_INCOME_REQUIRES_CONFIRMATION';
  end if;
  perform public.record_financial_event(v_user, 'INCOME_DELETED', 'income', p_income_id,
    jsonb_build_object('amount', v_income.amount, 'received', v_income.state = 'received',
      'scheduled_date', v_income.scheduled_date, 'received_business_date', v_income.received_business_date));
  delete from public.incomes where id = p_income_id;
end;
$$;

create or replace function public.generate_recurring_incomes(
  p_today date,
  p_horizon_days integer default 30,
  p_user_id uuid default null
)
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_root public.incomes%rowtype;
  v_last date;
  v_next date;
  v_new_id uuid;
  v_count integer := 0;
  v_iterations integer;
  v_horizon integer := greatest(0, least(coalesce(p_horizon_days, 30), 90));
begin
  for v_root in
    select *
    from public.incomes
    where is_recurring
      and parent_recurring_id is null
      and (p_user_id is null or user_id = p_user_id)
    order by id
    for update
  loop
    v_last := coalesce(v_root.generated_through, v_root.recurrence_anchor);
    v_next := public.next_series_occurrence(v_root.recurrence_anchor, v_last, v_root.recurring_frequency);
    v_iterations := 0;

    while v_next <= p_today + v_horizon and v_iterations < 500 loop
      insert into public.incomes (
        user_id, category_id, title, description, amount, is_recurring,
        recurring_frequency, parent_recurring_id, generated_period, scheduled_date, state
      )
      select
        v_root.user_id, v_root.category_id, v_root.title, v_root.description,
        v_root.amount, true, v_root.recurring_frequency, v_root.id, v_next, v_next, 'pending'::public.income_state
      where not exists (
        select 1 from public.financial_events e
        where e.user_id = v_root.user_id and e.event_type = 'INCOME_GENERATED'
          and e.details->>'parent_recurring_id' = v_root.id::text
          and e.details->>'scheduled_date' = to_char(v_next, 'YYYY-MM-DD')
      )
      on conflict do nothing
      returning id into v_new_id;

      if v_new_id is not null then
        v_count := v_count + 1;
        perform public.record_financial_event(
          v_root.user_id, 'INCOME_GENERATED', 'income', v_new_id,
          jsonb_build_object(
            'parent_recurring_id', v_root.id,
            'scheduled_date', v_next,
            'amount', v_root.amount
          )
        );
        v_new_id := null;
      end if;

      v_last := v_next;
      v_next := public.next_series_occurrence(v_root.recurrence_anchor, v_last, v_root.recurring_frequency);
      v_iterations := v_iterations + 1;
    end loop;

    update public.incomes
    set generated_through = v_last,
        last_generated_at = now()
    where id = v_root.id;
  end loop;

  return v_count;
end;
$$;

-- Keep decimal values as JSON strings across PostgREST and React serialization.
create view public.credits_decimal with (security_invoker = true) as
  select id,
    user_id,
    category_id,
    request_id,
    title,
    description,
    creditor_name,
    principal_amount::text as principal_amount,
    interest_rate::text as interest_rate,
    rate_type,
    installment_count,
    start_date,
    first_due_date,
    amortization_type,
    state,
    settled_at,
    settlement_total::text as settlement_total,
    created_at,
    updated_at
  from public.credits;
revoke all on public.credits_decimal from public, anon, authenticated;
grant select on public.credits_decimal to authenticated;

create view public.installments_decimal with (security_invoker = true) as
  select id,
    credit_id,
    user_id,
    installment_number,
    due_date,
    principal_amount::text as principal_amount,
    interest_amount::text as interest_amount,
    total_amount::text as total_amount,
    remaining_balance::text as remaining_balance,
    state,
    paid_at,
    paid_business_date,
    created_at,
    updated_at
  from public.installments;
revoke all on public.installments_decimal from public, anon, authenticated;
grant select on public.installments_decimal to authenticated;

create view public.simple_accounts_decimal with (security_invoker = true) as
  select id,
    user_id,
    category_id,
    request_id,
    title,
    description,
    counterparty_name,
    type,
    initial_amount::text as initial_amount,
    remaining_balance::text as remaining_balance,
    initial_due_date,
    due_date,
    state,
    paid_at,
    paid_business_date,
    created_at,
    updated_at
  from public.simple_accounts;
revoke all on public.simple_accounts_decimal from public, anon, authenticated;
grant select on public.simple_accounts_decimal to authenticated;

create view public.incomes_decimal with (security_invoker = true) as
  select id,
    user_id,
    category_id,
    request_id,
    title,
    description,
    amount::text as amount,
    is_recurring,
    recurring_frequency,
    parent_recurring_id,
    scheduled_date,
    last_generated_at,
    generated_through,
    state,
    received_at,
    received_business_date,
    created_at,
    updated_at,
    generated_period,
    recurrence_anchor,
    recurrence_ended_at
  from public.incomes;
revoke all on public.incomes_decimal from public, anon, authenticated;
grant select on public.incomes_decimal to authenticated;

create view public.payments_decimal with (security_invoker = true) as
  select id,
    user_id,
    installment_id,
    simple_account_id,
    credit_id,
    idempotency_key,
    amount::text as amount,
    paid_at,
    business_date,
    recorded_at,
    created_at
  from public.payments;
revoke all on public.payments_decimal from public, anon, authenticated;
grant select on public.payments_decimal to authenticated;

create or replace function public.get_finance_snapshot()
returns jsonb language sql stable security invoker set search_path = public, pg_temp as $$
  select jsonb_build_object(
    'today', public.current_business_date(),
    'categories', coalesce((select jsonb_agg(c) from public.categories c), '[]'),
    'credits', coalesce((select jsonb_agg(c order by created_at desc, id) from public.credits_decimal c), '[]'),
    'installments', coalesce((select jsonb_agg(i order by due_date, id) from public.installments_decimal i), '[]'),
    'accounts', coalesce((select jsonb_agg(a order by due_date, id) from public.simple_accounts_decimal a), '[]'),
    'incomes', coalesce((select jsonb_agg(i order by scheduled_date desc, id) from public.incomes_decimal i), '[]'),
    'payments', coalesce((select jsonb_agg(p order by business_date desc, id) from public.payments_decimal p), '[]')
  );
$$;

create function public.preview_credit_plan(
  p_principal text, p_rate_percent text, p_rate_type public.rate_type,
  p_installments integer, p_first_due_date date
)
returns table (installment_amount text, total text, interest text)
language sql immutable security definer set search_path = public, pg_temp as $$
  select max(total_amount) filter (where installment_number = 1)::text,
    sum(total_amount)::text, sum(interest_amount)::text
  from public.build_amortization_plan(p_principal::numeric, p_rate_percent::numeric,
    p_rate_type, p_installments, p_first_due_date);
$$;
revoke all on function public.preview_credit_plan(text, text, public.rate_type, integer, date)
  from public, anon, authenticated;
grant execute on function public.preview_credit_plan(text, text, public.rate_type, integer, date)
  to authenticated;
revoke execute on function public.build_amortization_plan(numeric, numeric, public.rate_type, integer, date)
  from authenticated;

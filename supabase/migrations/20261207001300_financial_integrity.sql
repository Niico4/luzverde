-- Older liquidation RPCs assigned paid dates without a corresponding installment payment.
-- Keep that schedule, but mark those rows as closed by liquidation instead of individual payment.
update public.installments i
set state = 'settled', paid_at = null, paid_business_date = null
from public.credits c
where i.credit_id = c.id and c.state = 'liquidated' and i.state in ('paid', 'paid_late')
  and exists (select 1 from public.payments p where p.credit_id = c.id)
  and not exists (select 1 from public.payments p where p.installment_id = i.id);

-- Validate raw RPC inputs before NUMERIC column coercion can round them.
create function public.valid_money(p_value numeric)
returns boolean
language sql immutable
set search_path = public, pg_temp
as $$
  select coalesce(p_value between 0 and 999999999999.99 and p_value = trunc(p_value, 2), false);
$$;

alter table public.credits add constraint credits_finite_amounts
  check (public.valid_money(principal_amount) and
    (settlement_total is null or public.valid_money(settlement_total))) not valid;
alter table public.installments add constraint installments_finite_positive_amounts
  check (public.valid_money(principal_amount) and public.valid_money(interest_amount) and
    public.valid_money(remaining_balance) and public.valid_money(total_amount) and total_amount > 0)
  not valid;
alter table public.installments add constraint installments_settled_without_payment_dates
  check (state <> 'settled' or (paid_at is null and paid_business_date is null));
alter table public.simple_accounts add constraint accounts_finite_amounts
  check (public.valid_money(initial_amount) and public.valid_money(remaining_balance)) not valid;
alter table public.payments add constraint payments_finite_amount check (public.valid_money(amount)) not valid;
alter table public.incomes add constraint incomes_finite_amount check (public.valid_money(amount)) not valid;

-- A receipt survives deletion of its result. Lock by user and key before locking entities.
create table public.financial_requests (
  user_id uuid not null references public.users(id) on delete cascade,
  request_id uuid not null,
  operation text not null,
  parameters jsonb not null,
  result_id uuid not null,
  primary key (user_id, request_id)
);
alter table public.financial_requests enable row level security;
revoke all on public.financial_requests from public, anon, authenticated;

create function public.find_financial_request(
  p_user uuid, p_key uuid, p_operation text, p_parameters jsonb
)
returns uuid
language plpgsql
set search_path = public, pg_temp
as $$
declare
  v_request public.financial_requests%rowtype;
begin
  if p_key is null then
    raise exception 'IDEMPOTENCY_KEY_REQUIRED';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(p_user::text || ':' || p_key::text, 0));
  select * into v_request from public.financial_requests
  where user_id = p_user and request_id = p_key;
  if not found then return null; end if;
  if v_request.operation <> p_operation or v_request.parameters <> p_parameters then
    raise exception 'IDEMPOTENCY_KEY_REUSED';
  end if;
  return v_request.result_id;
end;
$$;
revoke all on function public.find_financial_request(uuid, uuid, text, jsonb)
  from public, anon, authenticated;

-- Preserve the original calendar even when a generated occurrence is edited.
alter table public.incomes
  add column recurrence_date date,
  add column recurrence_ended_at timestamptz;
update public.incomes set recurrence_date = scheduled_date where is_recurring;
-- Previous cancellations may have detached generated occurrences without disabling their flag.
update public.incomes i set is_recurring = false, recurring_frequency = null
where i.is_recurring and i.parent_recurring_id is null and exists (
  select 1 from public.financial_events e
  where e.user_id = i.user_id and e.entity_id = i.id and e.event_type = 'INCOME_GENERATED'
);
drop index public.incomes_series_date_unique;
create unique index incomes_series_date_unique
  on public.incomes(parent_recurring_id, recurrence_date) where parent_recurring_id is not null;

create function public.set_income_recurrence_date()
returns trigger language plpgsql set search_path = public, pg_temp as $$
begin
  if new.is_recurring and new.recurrence_date is null then
    new.recurrence_date := new.scheduled_date;
  end if;
  return new;
end;
$$;
create trigger incomes_recurrence_date
  before insert or update on public.incomes
  for each row execute function public.set_income_recurrence_date();

-- One statement, one MVCC snapshot. RLS is applied as the authenticated caller.
create function public.get_finance_snapshot()
returns jsonb language sql stable security invoker set search_path = public, pg_temp as $$
  select jsonb_build_object(
    'today', public.current_business_date(),
    'categories', coalesce((select jsonb_agg(c) from public.categories c), '[]'),
    'credits', coalesce((select jsonb_agg(c order by created_at desc, id) from public.credits c), '[]'),
    'installments', coalesce((select jsonb_agg(i order by due_date, id) from public.installments i), '[]'),
    'accounts', coalesce((select jsonb_agg(a order by due_date, id) from public.simple_accounts a), '[]'),
    'incomes', coalesce((select jsonb_agg(i order by scheduled_date desc, id) from public.incomes i), '[]'),
    'payments', coalesce((select jsonb_agg(p order by business_date desc, id) from public.payments p), '[]')
  );
$$;
revoke all on function public.get_finance_snapshot() from public, anon, authenticated;
grant execute on function public.get_finance_snapshot() to authenticated;

-- Monthly occurrences come from the contractual anchor, even after February.
create function public.next_series_occurrence(p_anchor date, p_last date, p_frequency public.recurring_frequency)
returns date language sql immutable set search_path = public, pg_temp as $$
  select case when p_frequency = 'MONTHLY' then public.add_months(p_anchor,
    (extract(year from p_last)::int - extract(year from p_anchor)::int) * 12
    + extract(month from p_last)::int - extract(month from p_anchor)::int + 1)
  else public.next_occurrence(p_last, p_frequency) end;
$$;

alter table public.simple_accounts drop constraint simple_accounts_due_date_valid;

create function public.preserve_initial_due_date()
returns trigger language plpgsql set search_path = public, pg_temp as $$
begin
  if new.initial_due_date is distinct from old.initial_due_date then
    raise exception 'INITIAL_DUE_DATE_IMMUTABLE';
  end if;
  return new;
end;
$$;
create trigger simple_accounts_initial_due_date_immutable
  before update of initial_due_date on public.simple_accounts
  for each row execute function public.preserve_initial_due_date();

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
set search_path = public, pg_temp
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
  if not public.valid_money(p_principal) or p_principal <= 0 then
    raise exception 'INVALID_PRINCIPAL';
  end if;
  if p_installments is null or p_installments < 1 or p_installments > 360 then
    raise exception 'INVALID_INSTALLMENT_COUNT';
  end if;
  if p_first_due_date is null or not isfinite(p_first_due_date) then
    raise exception 'INVALID_DATES';
  end if;
  if p_rate_percent is null or not (p_rate_percent >= 0 and p_rate_percent < 1000
      and p_rate_percent = trunc(p_rate_percent, 6)) or p_rate_type is null then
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
    if not public.valid_money(v_total) or v_total <= 0 or (v_i < p_installments and v_balance <= 0) then
      raise exception 'INVALID_AMORTIZATION_PLAN';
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
revoke all on function public.build_amortization_plan(numeric, numeric, public.rate_type, integer, date)
  from public, anon, authenticated;
grant execute on function public.build_amortization_plan(numeric, numeric, public.rate_type, integer, date)
  to authenticated, service_role;

create or replace function public.create_credit(
  p_title text,
  p_creditor_name text,
  p_description text,
  p_category_id uuid,
  p_principal numeric,
  p_interest_rate numeric,
  p_rate_type public.rate_type,
  p_installment_count integer,
  p_start_date date,
  p_first_due_date date,
  p_historical_paid_installments integer default 0,
  p_historical_paid_on date default null,
  p_request_id uuid default gen_random_uuid()
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := public.require_user_id();
  v_credit_id uuid;
  v_existing uuid;
  v_plan record;
  v_installment_id uuid;
  v_paid_on date := p_historical_paid_on;
  v_historical integer := coalesce(p_historical_paid_installments, 0);
  v_today date := public.current_business_date();
  v_paid_state public.installment_state;
  v_remaining integer;
  v_parameters jsonb := jsonb_build_array(btrim(p_title), nullif(btrim(p_creditor_name), ''), nullif(btrim(p_description), ''),
    p_category_id, p_principal, p_interest_rate, p_rate_type, p_installment_count, p_start_date,
    p_first_due_date, v_historical, case when v_historical > 0 then v_paid_on end);
  v_replay uuid;
begin
  v_replay := public.find_financial_request(v_user_id, p_request_id, 'create_credit', v_parameters);
  if v_replay is not null then return v_replay; end if;
  select id into v_existing
  from public.credits
  where user_id = v_user_id and request_id = p_request_id;
  if v_existing is not null then
    raise exception 'LEGACY_IDEMPOTENCY_KEY_REUSED';
  end if;

  if p_title is null or char_length(btrim(p_title)) = 0 then
    raise exception 'TITLE_REQUIRED';
  end if;
  if not public.valid_money(p_principal) or p_principal <= 0 then
    raise exception 'INVALID_PRINCIPAL';
  end if;
  if p_interest_rate is null or p_interest_rate < 0 then
    raise exception 'INVALID_RATE';
  end if;
  if p_installment_count is null or p_installment_count < 1 or p_installment_count > 360 then
    raise exception 'INVALID_INSTALLMENT_COUNT';
  end if;
  if p_start_date is null or p_first_due_date is null or p_first_due_date <= p_start_date then
    raise exception 'INVALID_DATES';
  end if;
  if p_start_date > v_today + 366 then
    raise exception 'INVALID_START_DATE';
  end if;

  perform public.assert_category(v_user_id, p_category_id, 'CREDIT');

  if v_historical < 0 or v_historical > p_installment_count then
    raise exception 'INVALID_HISTORICAL_INSTALLMENTS';
  end if;
  if v_historical > 0 then
    if v_paid_on is null then
      raise exception 'HISTORICAL_PAYMENT_DATE_REQUIRED';
    end if;
    if v_paid_on > v_today then
      raise exception 'HISTORICAL_PAYMENT_DATE_MUST_BE_PAST';
    end if;
    if v_paid_on < p_start_date then
      raise exception 'HISTORICAL_PAYMENT_DATE_BEFORE_START';
    end if;
  end if;

  insert into public.credits (
    user_id, category_id, request_id, title, creditor_name, description,
    principal_amount, interest_rate, rate_type, installment_count, start_date,
    first_due_date, state
  )
  values (
    v_user_id, p_category_id, p_request_id, btrim(p_title), nullif(btrim(p_creditor_name), ''),
    nullif(btrim(p_description), ''), p_principal, p_interest_rate, p_rate_type,
    p_installment_count, p_start_date, p_first_due_date, 'active'
  )
  returning id into v_credit_id;

  for v_plan in
    select *
    from public.build_amortization_plan(
      p_principal, p_interest_rate, p_rate_type, p_installment_count, p_first_due_date
    )
  loop
    insert into public.installments (
      credit_id, user_id, installment_number, due_date, principal_amount,
      interest_amount, total_amount, remaining_balance, state
    )
    values (
      v_credit_id, v_user_id, v_plan.installment_number, v_plan.due_date,
      v_plan.principal_amount, v_plan.interest_amount, v_plan.total_amount,
      v_plan.remaining_balance, 'pending'
    )
    returning id into v_installment_id;

    if v_plan.installment_number <= v_historical then
      v_paid_state := case when v_paid_on > v_plan.due_date then 'paid_late' else 'paid' end;

      update public.installments
      set state = v_paid_state,
          paid_at = (v_paid_on::timestamp + time '12:00') at time zone 'America/Bogota',
          paid_business_date = v_paid_on
      where id = v_installment_id;

      insert into public.payments (
        user_id, installment_id, idempotency_key, amount, paid_at,
        business_date, recorded_at
      )
      values (
        v_user_id, v_installment_id, gen_random_uuid(), v_plan.total_amount,
        (v_paid_on::timestamp + time '12:00') at time zone 'America/Bogota',
        v_paid_on, now()
      );

      perform public.record_financial_event(
        v_user_id, 'INSTALLMENT_PAID', 'installment', v_installment_id,
        jsonb_build_object(
          'credit_id', v_credit_id,
          'installment_number', v_plan.installment_number,
          'amount', v_plan.total_amount,
          'historical', true,
          'business_date', v_paid_on
        )
      );
    end if;
  end loop;

  select count(*) into v_remaining
  from public.installments
  where credit_id = v_credit_id and state = 'pending';

  if v_remaining = 0 then
    update public.credits set state = 'completed' where id = v_credit_id;
    perform public.record_financial_event(
      v_user_id, 'CREDIT_COMPLETED', 'credit', v_credit_id, '{}'::jsonb
    );
  end if;

  perform public.record_financial_event(
    v_user_id, 'CREDIT_CREATED', 'credit', v_credit_id,
    jsonb_build_object(
      'principal', p_principal,
      'installments', p_installment_count,
      'historical_paid_installments', v_historical
    )
  );

  insert into public.financial_requests (user_id, request_id, operation, parameters, result_id)
  values (v_user_id, p_request_id, 'create_credit', v_parameters, v_credit_id);
  return v_credit_id;
end;
$$;

create or replace function public.create_simple_account(
  p_title text,
  p_description text,
  p_counterparty_name text,
  p_category_id uuid,
  p_type public.simple_account_type,
  p_amount numeric,
  p_due_date date,
  p_historical_paid_amount numeric default 0,
  p_historical_paid_on date default null,
  p_request_id uuid default gen_random_uuid()
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := public.require_user_id();
  v_today date := public.current_business_date();
  v_account_id uuid;
  v_existing uuid;
  v_paid numeric := coalesce(p_historical_paid_amount, 0);
  v_remaining numeric;
  v_state public.simple_account_state;
  v_paid_at timestamptz;
  v_business_date date;
  v_parameters jsonb := jsonb_build_array(btrim(p_title), nullif(btrim(p_description), ''), nullif(btrim(p_counterparty_name), ''),
    p_category_id, p_type, p_amount, p_due_date, v_paid, case when v_paid > 0 then p_historical_paid_on end);
  v_replay uuid;
begin
  v_replay := public.find_financial_request(v_user_id, p_request_id, 'create_simple_account', v_parameters);
  if v_replay is not null then return v_replay; end if;
  select id into v_existing
  from public.simple_accounts
  where user_id = v_user_id and request_id = p_request_id;
  if v_existing is not null then
    raise exception 'LEGACY_IDEMPOTENCY_KEY_REUSED';
  end if;

  if p_title is null or char_length(btrim(p_title)) = 0 then
    raise exception 'TITLE_REQUIRED';
  end if;
  if not public.valid_money(p_amount) or p_amount <= 0 then
    raise exception 'INVALID_AMOUNT';
  end if;
  if p_due_date is null then
    raise exception 'INVALID_DUE_DATE';
  end if;
  if p_type is null then
    raise exception 'TYPE_REQUIRED';
  end if;
  if not public.valid_money(v_paid) or v_paid > p_amount then
    raise exception 'INVALID_HISTORICAL_PAYMENT';
  end if;
  if v_paid > 0 then
    if p_historical_paid_on is null then
      raise exception 'HISTORICAL_PAYMENT_DATE_REQUIRED';
    end if;
    if p_historical_paid_on > v_today then
      raise exception 'HISTORICAL_PAYMENT_DATE_MUST_BE_PAST';
    end if;
  end if;

  perform public.assert_category(v_user_id, p_category_id, 'SIMPLE_ACCOUNT');

  v_remaining := round(p_amount - v_paid, 2);
  if v_remaining = 0 then
    v_state := 'paid';
    v_paid_at := (p_historical_paid_on::timestamp + time '12:00') at time zone 'America/Bogota';
    v_business_date := p_historical_paid_on;
  elsif p_due_date < v_today then
    v_state := 'overdue';
  else
    v_state := 'pending';
  end if;

  insert into public.simple_accounts (
    user_id, category_id, request_id, title, description, counterparty_name,
    type, initial_amount, remaining_balance, initial_due_date, due_date,
    state, paid_at, paid_business_date
  )
  values (
    v_user_id, p_category_id, p_request_id, btrim(p_title),
    nullif(btrim(p_description), ''), nullif(btrim(p_counterparty_name), ''),
    p_type, p_amount, v_remaining, p_due_date, p_due_date,
    v_state, v_paid_at, v_business_date
  )
  returning id into v_account_id;

  if v_paid > 0 then
    insert into public.payments (
      user_id, simple_account_id, idempotency_key, amount, paid_at,
      business_date, recorded_at
    )
    values (
      v_user_id, v_account_id, gen_random_uuid(), v_paid,
      (p_historical_paid_on::timestamp + time '12:00') at time zone 'America/Bogota',
      p_historical_paid_on, now()
    );

    perform public.record_financial_event(
      v_user_id, 'SIMPLE_ACCOUNT_PAYMENT', 'simple_account', v_account_id,
      jsonb_build_object(
        'amount', v_paid,
        'historical', true,
        'business_date', p_historical_paid_on,
        'direction', case when p_type = 'ACCOUNT_RECEIVABLE' then 'INFLOW' else 'OUTFLOW' end
      )
    );
  end if;

  perform public.record_financial_event(
    v_user_id, 'SIMPLE_ACCOUNT_CREATED', 'simple_account', v_account_id,
    jsonb_build_object('type', p_type, 'amount', p_amount, 'historical_paid', v_paid)
  );

  insert into public.financial_requests (user_id, request_id, operation, parameters, result_id)
  values (v_user_id, p_request_id, 'create_simple_account', v_parameters, v_account_id);
  return v_account_id;
end;
$$;

create or replace function public.create_income(
  p_title text,
  p_description text,
  p_category_id uuid,
  p_amount numeric,
  p_scheduled_date date,
  p_is_recurring boolean default false,
  p_frequency public.recurring_frequency default null,
  p_received boolean default false,
  p_request_id uuid default gen_random_uuid()
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := public.require_user_id();
  v_today date := public.current_business_date();
  v_income_id uuid;
  v_existing uuid;
  v_state public.income_state := 'pending';
  v_received_at timestamptz;
  v_received_business_date date;
  v_parameters jsonb := jsonb_build_array(btrim(p_title), nullif(btrim(p_description), ''), p_category_id, p_amount,
    p_scheduled_date, p_is_recurring, p_frequency, p_received);
  v_replay uuid;
begin
  v_replay := public.find_financial_request(v_user_id, p_request_id, 'create_income', v_parameters);
  if v_replay is not null then return v_replay; end if;
  select id into v_existing
  from public.incomes
  where user_id = v_user_id and request_id = p_request_id;
  if v_existing is not null then
    raise exception 'LEGACY_IDEMPOTENCY_KEY_REUSED';
  end if;

  if p_title is null or char_length(btrim(p_title)) = 0 then
    raise exception 'TITLE_REQUIRED';
  end if;
  if not public.valid_money(p_amount) or p_amount <= 0 then
    raise exception 'INVALID_AMOUNT';
  end if;
  if p_scheduled_date is null then
    raise exception 'INVALID_DATE';
  end if;
  if p_is_recurring and p_frequency is null then
    raise exception 'FREQUENCY_REQUIRED';
  end if;
  if not p_is_recurring and p_frequency is not null then
    raise exception 'FREQUENCY_NOT_ALLOWED';
  end if;
  if p_received and p_scheduled_date > v_today then
    raise exception 'FUTURE_INCOME_CANNOT_BE_RECEIVED';
  end if;

  perform public.assert_category(v_user_id, p_category_id, 'INCOME');

  if p_received then
    v_state := 'received';
    v_received_at := now();
    v_received_business_date := p_scheduled_date;
  end if;

  insert into public.incomes (
    user_id, category_id, request_id, title, description, amount, is_recurring,
    recurring_frequency, scheduled_date, state, received_at, received_business_date
  )
  values (
    v_user_id, p_category_id, p_request_id, btrim(p_title),
    nullif(btrim(p_description), ''), p_amount, p_is_recurring,
    case when p_is_recurring then p_frequency else null end,
    p_scheduled_date, v_state, v_received_at, v_received_business_date
  )
  returning id into v_income_id;

  perform public.record_financial_event(
    v_user_id, 'INCOME_CREATED', 'income', v_income_id,
    jsonb_build_object(
      'amount', p_amount,
      'scheduled_date', p_scheduled_date,
      'received', p_received,
      'recurring', p_is_recurring
    )
  );

  insert into public.financial_requests (user_id, request_id, operation, parameters, result_id)
  values (v_user_id, p_request_id, 'create_income', v_parameters, v_income_id);
  return v_income_id;
end;
$$;

create or replace function public.update_credit(
  p_credit_id uuid,
  p_title text,
  p_creditor_name text,
  p_description text,
  p_category_id uuid,
  p_principal numeric,
  p_interest_rate numeric,
  p_rate_type public.rate_type,
  p_installment_count integer,
  p_start_date date,
  p_first_due_date date
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := public.require_user_id();
  v_credit public.credits%rowtype;
  v_plan record;
begin
  select * into v_credit
  from public.credits
  where id = p_credit_id and user_id = v_user_id
  for update;

  if not found then
    raise exception 'CREDIT_NOT_FOUND';
  end if;
  if v_credit.state <> 'active' then
    raise exception 'CREDIT_NOT_EDITABLE';
  end if;
  if exists (
    select 1
    from public.payments p
    join public.installments i on i.id = p.installment_id
    where i.credit_id = p_credit_id
    union all
    select 1 from public.payments p where p.credit_id = p_credit_id
  ) then
    raise exception 'CREDIT_HAS_PAYMENTS';
  end if;
  if exists (
    select 1 from public.installments
    where credit_id = p_credit_id and state in ('paid', 'paid_late')
  ) then
    raise exception 'CREDIT_HAS_PAYMENTS';
  end if;
  if not public.valid_money(p_principal) or p_principal <= 0
     or p_installment_count is null or p_installment_count < 1 or p_installment_count > 360
     or p_first_due_date <= p_start_date then
    raise exception 'INVALID_CREDIT_DATA';
  end if;

  perform public.assert_category(v_user_id, p_category_id, 'CREDIT');

  delete from public.installments where credit_id = p_credit_id;

  update public.credits
  set title = btrim(p_title),
      creditor_name = nullif(btrim(p_creditor_name), ''),
      description = nullif(btrim(p_description), ''),
      category_id = p_category_id,
      principal_amount = p_principal,
      interest_rate = p_interest_rate,
      rate_type = p_rate_type,
      installment_count = p_installment_count,
      start_date = p_start_date,
      first_due_date = p_first_due_date,
      state = 'active'
  where id = p_credit_id;

  for v_plan in
    select *
    from public.build_amortization_plan(
      p_principal, p_interest_rate, p_rate_type, p_installment_count, p_first_due_date
    )
  loop
    insert into public.installments (
      credit_id, user_id, installment_number, due_date, principal_amount,
      interest_amount, total_amount, remaining_balance, state
    )
    values (
      p_credit_id, v_user_id, v_plan.installment_number, v_plan.due_date,
      v_plan.principal_amount, v_plan.interest_amount, v_plan.total_amount,
      v_plan.remaining_balance, 'pending'
    );
  end loop;

  perform public.record_financial_event(
    v_user_id, 'CREDIT_UPDATED', 'credit', p_credit_id,
    jsonb_build_object('principal', p_principal, 'installments', p_installment_count,
      'previous_start_date', v_credit.start_date, 'start_date', p_start_date,
      'previous_first_due_date', v_credit.first_due_date, 'first_due_date', p_first_due_date)
  );

  return p_credit_id;
end;
$$;

create or replace function public.pay_installment(
  p_installment_id uuid,
  p_idempotency_key uuid
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := public.require_user_id();
  v_today date := public.current_business_date();
  v_installment public.installments%rowtype;
  v_credit public.credits%rowtype;
  v_payment public.payments%rowtype;
  v_payment_id uuid;
  v_new_state public.installment_state;
  v_parameters jsonb := jsonb_build_array(p_installment_id);
  v_replay uuid;
begin
  v_replay := public.find_financial_request(v_user_id, p_idempotency_key, 'pay_installment', v_parameters);
  if v_replay is not null then return v_replay; end if;
  select * into v_payment
  from public.payments
  where user_id = v_user_id and idempotency_key = p_idempotency_key;

  if found then
    if v_payment.installment_id = p_installment_id then
      return v_payment.id;
    end if;
    raise exception 'IDEMPOTENCY_KEY_REUSED';
  end if;

  select c.* into v_credit from public.credits c
  join public.installments i on i.credit_id = c.id
  where i.id = p_installment_id and i.user_id = v_user_id and c.user_id = v_user_id
  for update of c;
  if not found then raise exception 'INSTALLMENT_NOT_FOUND'; end if;

  select * into v_installment from public.installments
  where id = p_installment_id and credit_id = v_credit.id for update;
  if not found then raise exception 'INSTALLMENT_NOT_FOUND'; end if;
  if v_installment.state not in ('pending', 'overdue') then
    raise exception 'INSTALLMENT_NOT_PAYABLE';
  end if;

  if v_credit.state <> 'active' then
    raise exception 'CREDIT_NOT_ACTIVE';
  end if;

  if exists (
    select 1
    from public.installments i
    where i.credit_id = v_credit.id
      and i.installment_number < v_installment.installment_number
      and i.state not in ('paid', 'paid_late', 'cancelled')
  ) then
    raise exception 'CHRONOLOGICAL_PAYMENT_REQUIRED';
  end if;

  v_new_state := case
    when v_installment.state = 'overdue' or v_today > v_installment.due_date then 'paid_late'
    else 'paid'
  end;

  insert into public.payments (
    user_id, installment_id, idempotency_key, amount, paid_at, business_date
  )
  values (
    v_user_id, p_installment_id, p_idempotency_key, v_installment.total_amount,
    now(), v_today
  )
  returning id into v_payment_id;

  update public.installments
  set state = v_new_state,
      paid_at = now(),
      paid_business_date = v_today
  where id = p_installment_id;

  if not exists (
    select 1
    from public.installments
    where credit_id = v_credit.id and state not in ('paid', 'paid_late', 'cancelled')
  ) then
    update public.credits set state = 'completed' where id = v_credit.id;
    perform public.record_financial_event(
      v_user_id, 'CREDIT_COMPLETED', 'credit', v_credit.id, '{}'::jsonb
    );
  end if;

  perform public.record_financial_event(
    v_user_id, 'INSTALLMENT_PAID', 'installment', p_installment_id,
    jsonb_build_object(
      'credit_id', v_credit.id,
      'installment_number', v_installment.installment_number,
      'amount', v_installment.total_amount,
      'business_date', v_today
    )
  );

  insert into public.financial_requests (user_id, request_id, operation, parameters, result_id)
  values (v_user_id, p_idempotency_key, 'pay_installment', v_parameters, v_payment_id);
  return v_payment_id;
end;
$$;

create or replace function public.pay_simple_account(
  p_account_id uuid,
  p_amount numeric,
  p_idempotency_key uuid
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := public.require_user_id();
  v_today date := public.current_business_date();
  v_account public.simple_accounts%rowtype;
  v_payment public.payments%rowtype;
  v_payment_id uuid;
  v_new_balance numeric(14, 2);
  v_new_state public.simple_account_state;
  v_parameters jsonb := jsonb_build_array(p_account_id, p_amount);
  v_replay uuid;
begin
  v_replay := public.find_financial_request(v_user_id, p_idempotency_key, 'pay_simple_account', v_parameters);
  if v_replay is not null then return v_replay; end if;
  select * into v_payment
  from public.payments
  where user_id = v_user_id and idempotency_key = p_idempotency_key;

  if found then
    if v_payment.simple_account_id = p_account_id and v_payment.amount = p_amount then
      return v_payment.id;
    end if;
    raise exception 'IDEMPOTENCY_KEY_REUSED';
  end if;

  select * into v_account
  from public.simple_accounts
  where id = p_account_id and user_id = v_user_id
  for update;

  if not found then
    raise exception 'SIMPLE_ACCOUNT_NOT_FOUND';
  end if;

  if v_account.state = 'paid' then
    raise exception 'SIMPLE_ACCOUNT_ALREADY_PAID';
  end if;
  if not public.valid_money(p_amount) or p_amount <= 0 then
    raise exception 'INVALID_PAYMENT_AMOUNT';
  end if;
  if p_amount > v_account.remaining_balance then
    raise exception 'PAYMENT_EXCEEDS_REMAINING_BALANCE';
  end if;

  v_new_balance := round(v_account.remaining_balance - p_amount, 2);

  insert into public.payments (
    user_id, simple_account_id, idempotency_key, amount, paid_at, business_date
  )
  values (v_user_id, p_account_id, p_idempotency_key, p_amount, now(), v_today)
  returning id into v_payment_id;

  if v_new_balance = 0 then
    v_new_state := 'paid';
  elsif v_account.due_date < v_today then
    v_new_state := 'overdue';
  elsif v_account.state = 'rescheduled' then
    v_new_state := 'rescheduled';
  else
    v_new_state := 'pending';
  end if;

  update public.simple_accounts
  set remaining_balance = v_new_balance,
      state = v_new_state,
      paid_at = case when v_new_state = 'paid' then now() else null end,
      paid_business_date = case when v_new_state = 'paid' then v_today else null end
  where id = p_account_id;

  perform public.record_financial_event(
    v_user_id, 'SIMPLE_ACCOUNT_PAYMENT', 'simple_account', p_account_id,
    jsonb_build_object(
      'amount', p_amount,
      'remaining_balance', v_new_balance,
      'business_date', v_today,
      'direction', case when v_account.type = 'ACCOUNT_RECEIVABLE' then 'INFLOW' else 'OUTFLOW' end
    )
  );

  insert into public.financial_requests (user_id, request_id, operation, parameters, result_id)
  values (v_user_id, p_idempotency_key, 'pay_simple_account', v_parameters, v_payment_id);
  return v_payment_id;
end;
$$;

create or replace function public.reschedule_simple_account(
  p_account_id uuid,
  p_new_due_date date,
  p_reason text,
  p_request_id uuid default gen_random_uuid()
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := public.require_user_id();
  v_today date := public.current_business_date();
  v_account public.simple_accounts%rowtype;
  v_record_id uuid;
  v_parameters jsonb := jsonb_build_array(p_account_id, p_new_due_date, nullif(btrim(p_reason), ''));
  v_replay uuid;
begin
  v_replay := public.find_financial_request(v_user_id, p_request_id, 'reschedule_simple_account', v_parameters);
  if v_replay is not null then return v_replay; end if;
  select id into v_record_id
  from public.rescheduling_records
  where simple_account_id = p_account_id
    and user_id = v_user_id
    and request_id = p_request_id;

  if v_record_id is not null then
    raise exception 'LEGACY_IDEMPOTENCY_KEY_REUSED';
  end if;

  select * into v_account
  from public.simple_accounts
  where id = p_account_id and user_id = v_user_id
  for update;

  if not found then
    raise exception 'SIMPLE_ACCOUNT_NOT_FOUND';
  end if;
  if v_account.state = 'paid' or v_account.remaining_balance <= 0 then
    raise exception 'SIMPLE_ACCOUNT_ALREADY_PAID';
  end if;
  if v_account.state not in ('pending', 'overdue', 'rescheduled') then
    raise exception 'SIMPLE_ACCOUNT_NOT_RESCHEDULABLE';
  end if;
  if p_new_due_date is null or p_new_due_date <= v_today then
    raise exception 'NEW_DUE_DATE_MUST_BE_FUTURE';
  end if;
  if p_new_due_date = v_account.due_date then
    raise exception 'NEW_DUE_DATE_MUST_DIFFER';
  end if;

  insert into public.rescheduling_records (
    simple_account_id, user_id, request_id, reason, previous_state,
    previous_due_date, new_due_date
  )
  values (
    p_account_id, v_user_id, p_request_id, nullif(btrim(p_reason), ''),
    v_account.state, v_account.due_date, p_new_due_date
  )
  returning id into v_record_id;

  update public.simple_accounts
  set due_date = p_new_due_date,
      state = 'rescheduled'
  where id = p_account_id;

  perform public.record_financial_event(
    v_user_id, 'SIMPLE_ACCOUNT_RESCHEDULED', 'simple_account', p_account_id,
    jsonb_build_object(
      'previous_due_date', v_account.due_date,
      'new_due_date', p_new_due_date,
      'previous_state', v_account.state,
      'reason', nullif(btrim(p_reason), '')
    )
  );

  insert into public.financial_requests (user_id, request_id, operation, parameters, result_id)
  values (v_user_id, p_request_id, 'reschedule_simple_account', v_parameters, v_record_id);
  return v_record_id;
end;
$$;

create or replace function public.update_simple_account(
  p_account_id uuid,
  p_title text,
  p_description text,
  p_counterparty_name text,
  p_category_id uuid,
  p_type public.simple_account_type,
  p_amount numeric,
  p_due_date date
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := public.require_user_id();
  v_today date := public.current_business_date();
  v_account public.simple_accounts%rowtype;
  v_new_state public.simple_account_state;
begin
  select * into v_account
  from public.simple_accounts
  where id = p_account_id and user_id = v_user_id
  for update;

  if not found then
    raise exception 'SIMPLE_ACCOUNT_NOT_FOUND';
  end if;
  if v_account.state = 'paid' or v_account.remaining_balance < v_account.initial_amount then
    raise exception 'SIMPLE_ACCOUNT_HAS_PAYMENTS';
  end if;
  if exists (
    select 1 from public.payments where simple_account_id = p_account_id
  ) then
    raise exception 'SIMPLE_ACCOUNT_HAS_PAYMENTS';
  end if;
  if not public.valid_money(p_amount) or p_amount <= 0 or p_due_date is null then
    raise exception 'INVALID_SIMPLE_ACCOUNT_DATA';
  end if;
  if p_due_date is distinct from v_account.due_date then
    raise exception 'USE_RESCHEDULE_FOR_DUE_DATE_CHANGE';
  end if;

  perform public.assert_category(v_user_id, p_category_id, 'SIMPLE_ACCOUNT');

  v_new_state := case
    when p_due_date < v_today then 'overdue'
    when exists (select 1 from public.rescheduling_records where simple_account_id = p_account_id)
      then 'rescheduled'
    else 'pending'
  end;

  update public.simple_accounts
  set title = btrim(p_title),
      description = nullif(btrim(p_description), ''),
      counterparty_name = nullif(btrim(p_counterparty_name), ''),
      category_id = p_category_id,
      type = p_type,
      initial_amount = p_amount,
      remaining_balance = p_amount,
      state = v_new_state
  where id = p_account_id;

  perform public.record_financial_event(
    v_user_id, 'SIMPLE_ACCOUNT_UPDATED', 'simple_account', p_account_id,
    jsonb_build_object('amount', p_amount)
  );

  return p_account_id;
end;
$$;

create or replace function public.update_income(
  p_income_id uuid,
  p_title text,
  p_description text,
  p_category_id uuid,
  p_amount numeric,
  p_scheduled_date date,
  p_is_recurring boolean,
  p_frequency public.recurring_frequency,
  p_confirm_received boolean default false
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := public.require_user_id();
  v_income public.incomes%rowtype;
  v_received_business_date date;
begin
  select * into v_income
  from public.incomes
  where id = p_income_id and user_id = v_user_id
  for update;

  if not found then
    raise exception 'INCOME_NOT_FOUND';
  end if;
  if v_income.state = 'received' and p_confirm_received is distinct from true then
    raise exception 'RECEIVED_INCOME_REQUIRES_CONFIRMATION';
  end if;
  if not public.valid_money(p_amount) or p_amount <= 0 or p_scheduled_date is null then
    raise exception 'INVALID_INCOME_DATA';
  end if;
  if p_is_recurring and p_frequency is null then
    raise exception 'FREQUENCY_REQUIRED';
  end if;
  if not p_is_recurring and p_frequency is not null then
    raise exception 'FREQUENCY_NOT_ALLOWED';
  end if;

  if p_is_recurring is distinct from v_income.is_recurring
      or p_frequency is distinct from v_income.recurring_frequency then
    raise exception 'RECURRENCE_CHANGE_REQUIRES_NEW_SERIES';
  end if;

  perform public.assert_category(v_user_id, p_category_id, 'INCOME');

  v_received_business_date := case
    when v_income.state = 'received' then v_income.received_business_date
    else null
  end;

  update public.incomes
  set title = btrim(p_title),
      description = nullif(btrim(p_description), ''),
      category_id = p_category_id,
      amount = p_amount,
      scheduled_date = p_scheduled_date,
      is_recurring = p_is_recurring,
      recurring_frequency = case when p_is_recurring then p_frequency else null end,
      received_business_date = v_received_business_date
  where id = p_income_id;

  perform public.record_financial_event(
    v_user_id, 'INCOME_UPDATED', 'income', p_income_id,
    jsonb_build_object(
      'amount', p_amount,
      'scheduled_date', p_scheduled_date,
      'received', v_income.state = 'received',
      'previous_amount', v_income.amount,
      'previous_scheduled_date', v_income.scheduled_date,
      'received_business_date', v_income.received_business_date
    )
  );

  return p_income_id;
end;
$$;

create or replace function public.delete_income(
  p_income_id uuid,
  p_confirm_received boolean default false
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := public.require_user_id();
  v_today date := public.current_business_date();
  v_income public.incomes%rowtype;
begin
  select * into v_income
  from public.incomes
  where id = p_income_id and user_id = v_user_id
  for update;

  if not found then
    raise exception 'INCOME_NOT_FOUND';
  end if;
  if v_income.recurrence_ended_at is not null then
    return;
  end if;
  if v_income.is_recurring and v_income.parent_recurring_id is null then
    delete from public.incomes
    where parent_recurring_id = p_income_id and state = 'pending' and scheduled_date >= v_today;

    update public.incomes set parent_recurring_id = null, is_recurring = false, recurring_frequency = null
    where parent_recurring_id = p_income_id;

    update public.incomes set is_recurring = false, recurring_frequency = null,
      recurrence_ended_at = now()
    where id = p_income_id;
    perform public.record_financial_event(v_user_id, 'INCOME_UPDATED', 'income', p_income_id,
      jsonb_build_object('recurrence_ended', true));
    return;
  end if;

  if v_income.state = 'received' and p_confirm_received is distinct from true then
    raise exception 'RECEIVED_INCOME_REQUIRES_CONFIRMATION';
  end if;

  perform public.record_financial_event(
    v_user_id, 'INCOME_DELETED', 'income', p_income_id,
    jsonb_build_object('amount', v_income.amount, 'received', v_income.state = 'received')
  );

  delete from public.incomes where id = p_income_id;
end;
$$;

-- Retire the old RPC: there must be no path that silently pays the contract total.
drop function public.settle_credit(uuid, uuid);
drop function public.get_credit_settlement_quote(uuid);

create function public.get_credit_settlement_quote(p_credit_id uuid)
returns table (principal_remaining text, contractual_remaining text)
language sql stable security invoker set search_path = public, pg_temp as $$
  select coalesce(sum(i.principal_amount), 0)::text, coalesce(sum(i.total_amount), 0)::text
  from public.installments i
  join public.credits c on c.id = i.credit_id
  where c.id = p_credit_id and c.user_id = auth.uid() and c.state = 'active'
    and i.state in ('pending', 'overdue');
$$;
revoke all on function public.get_credit_settlement_quote(uuid) from public, anon, authenticated;
grant execute on function public.get_credit_settlement_quote(uuid) to authenticated;

create function public.settle_credit(
  p_credit_id uuid, p_idempotency_key uuid, p_amount numeric,
  p_expected_principal text, p_expected_contractual text
)
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_user_id uuid := public.require_user_id();
  v_today date := public.current_business_date();
  v_credit public.credits%rowtype;
  v_quote record;
  v_payment_id uuid;
  v_parameters jsonb := jsonb_build_array(p_credit_id, p_amount,
    p_expected_principal::numeric, p_expected_contractual::numeric);
begin
  v_payment_id := public.find_financial_request(v_user_id, p_idempotency_key, 'settle_credit', v_parameters);
  if v_payment_id is not null then return v_payment_id; end if;

  if not public.valid_money(p_amount) or p_amount <= 0 then
    raise exception 'INVALID_AMOUNT';
  end if;
  if exists (select 1 from public.payments where user_id = v_user_id and idempotency_key = p_idempotency_key) then
    raise exception 'IDEMPOTENCY_KEY_REUSED';
  end if;

  select * into v_credit from public.credits
  where id = p_credit_id and user_id = v_user_id for update;
  if not found then raise exception 'CREDIT_NOT_FOUND'; end if;
  if v_credit.state <> 'active' then raise exception 'CREDIT_NOT_ACTIVE'; end if;

  select * into v_quote from public.get_credit_settlement_quote(p_credit_id);
  if v_quote.contractual_remaining::numeric <= 0 then raise exception 'CREDIT_HAS_NO_PENDING_BALANCE'; end if;
  if v_quote.principal_remaining::numeric is distinct from p_expected_principal::numeric
      or v_quote.contractual_remaining::numeric is distinct from p_expected_contractual::numeric then
    raise exception 'SETTLEMENT_QUOTE_CHANGED';
  end if;

  insert into public.payments (user_id, credit_id, idempotency_key, amount, paid_at, business_date)
  values (v_user_id, p_credit_id, p_idempotency_key, p_amount, now(), v_today)
  returning id into v_payment_id;

  update public.installments set state = 'settled'
  where credit_id = p_credit_id and state in ('pending', 'overdue');
  update public.credits set state = 'liquidated', settled_at = now(), settlement_total = p_amount
  where id = p_credit_id;

  perform public.record_financial_event(v_user_id, 'CREDIT_SETTLED', 'credit', p_credit_id,
    jsonb_build_object('amount', p_amount, 'business_date', v_today,
      'principal_remaining', v_quote.principal_remaining::numeric,
      'contractual_remaining', v_quote.contractual_remaining::numeric));
  insert into public.financial_requests (user_id, request_id, operation, parameters, result_id)
  values (v_user_id, p_idempotency_key, 'settle_credit', v_parameters, v_payment_id);
  return v_payment_id;
end;
$$;
revoke all on function public.settle_credit(uuid, uuid, numeric, text, text) from public, anon, authenticated;
grant execute on function public.settle_credit(uuid, uuid, numeric, text, text) to authenticated;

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
  v_max date;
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
    select max(recurrence_date) into v_max
    from public.incomes
    where parent_recurring_id = v_root.id;

    v_last := greatest(
      v_root.recurrence_date,
      coalesce(v_max, v_root.recurrence_date),
      coalesce(v_root.generated_through, v_root.recurrence_date)
    );
    v_next := public.next_series_occurrence(v_root.recurrence_date, v_last, v_root.recurring_frequency);
    v_iterations := 0;

    while v_next <= p_today + v_horizon and v_iterations < 500 loop
      insert into public.incomes (
        user_id, category_id, title, description, amount, is_recurring,
        recurring_frequency, parent_recurring_id, scheduled_date, state
      )
      values (
        v_root.user_id, v_root.category_id, v_root.title, v_root.description,
        v_root.amount, true, v_root.recurring_frequency, v_root.id, v_next, 'pending'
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
      v_next := public.next_series_occurrence(v_root.recurrence_date, v_last, v_root.recurring_frequency);
      v_iterations := v_iterations + 1;
    end loop;

    update public.incomes
    set generated_through = greatest(coalesce(generated_through, scheduled_date), v_last),
        last_generated_at = now()
    where id = v_root.id;
  end loop;

  return v_count;
end;
$$;

create or replace function public.register_push_subscription(
  p_endpoint text,
  p_p256dh text,
  p_auth text,
  p_user_agent text default null
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := public.require_user_id();
  v_id uuid;
begin
  if p_endpoint is null or p_p256dh is null or p_auth is null then
    raise exception 'INVALID_PUSH_SUBSCRIPTION';
  end if;

  insert into public.push_subscriptions (user_id, endpoint, p256dh, auth, user_agent)
  values (v_user_id, p_endpoint, p_p256dh, p_auth, p_user_agent)
  on conflict (endpoint) do update
  set p256dh = excluded.p256dh,
      auth = excluded.auth,
      user_agent = excluded.user_agent
  where push_subscriptions.user_id = v_user_id
  returning id into v_id;

  if v_id is null then raise exception 'PUSH_SUBSCRIPTION_OWNED_BY_ANOTHER_USER'; end if;
  return v_id;
end;
$$;

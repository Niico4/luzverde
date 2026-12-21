-- Keep the range check shared by both builders and the write RPC preflights.
-- Callers have already validated the installment count (1..360).
create function public.validate_credit_schedule_dates(p_first_due_date date, p_installments integer)
returns void language plpgsql immutable set search_path = public, pg_temp as $$
begin
  if p_first_due_date is null or not isfinite(p_first_due_date) then
    raise exception 'INVALID_DATES';
  end if;
  if p_first_due_date not between date '0001-01-01' and date '9999-12-31' then
    raise exception 'INVALID_DUE_DATE';
  end if;
  -- Check the input before using add_months: PostgreSQL dates can exceed
  -- even the timestamp range used internally by that helper.
  if public.add_months(p_first_due_date, p_installments - 1) > date '9999-12-31' then
    raise exception 'INVALID_DUE_DATE';
  end if;
end;
$$;

revoke all on function public.validate_credit_schedule_dates(date, integer)
  from public, anon, authenticated, service_role;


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
  perform public.validate_credit_schedule_dates(p_first_due_date, p_installments);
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

create or replace function public.build_credit_schedule(
  p_mode public.credit_mode, p_known_installment_amount numeric, p_principal numeric,
  p_rate_percent numeric, p_rate_type public.rate_type, p_installments integer,
  p_first_due_date date
) returns table (
  installment_number integer, due_date date, principal_amount numeric,
  interest_amount numeric, total_amount numeric, remaining_balance numeric
) language plpgsql immutable set search_path = public, pg_temp as $$
begin
  perform public.validate_credit_mode(p_mode, p_known_installment_amount, p_principal,
    p_rate_percent, p_rate_type, p_installments);
  if p_mode = 'CALCULATED' then
    return query select * from public.build_amortization_plan(
      p_principal, p_rate_percent, p_rate_type, p_installments, p_first_due_date);
    return;
  end if;
  perform public.validate_credit_schedule_dates(p_first_due_date, p_installments);
  return query select installment, public.add_months(p_first_due_date, installment - 1),
    null::numeric, null::numeric, p_known_installment_amount::numeric(14,2), null::numeric
  from generate_series(1, p_installments) as series(installment);
end;
$$;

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
  p_request_id uuid default gen_random_uuid(),
  p_mode public.credit_mode default 'CALCULATED',
  p_known_installment_amount numeric default null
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
  -- Preserve the parameter receipt format for existing calculated credits.
  if p_mode = 'KNOWN' then
    v_parameters := v_parameters || jsonb_build_array(p_mode, p_known_installment_amount);
  end if;
  perform public.validate_credit_mode(p_mode, p_known_installment_amount, p_principal, p_interest_rate, p_rate_type, p_installment_count);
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
  if p_mode = 'CALCULATED' and (not public.valid_money(p_principal) or p_principal <= 0) then
    raise exception 'INVALID_PRINCIPAL';
  end if;
  if p_mode = 'CALCULATED' and (p_interest_rate is null or p_interest_rate < 0) then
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

  perform public.validate_credit_schedule_dates(p_first_due_date, p_installment_count);

  insert into public.credits (
    user_id, category_id, request_id, title, creditor_name, description,
    principal_amount, interest_rate, rate_type, installment_count, start_date,
    first_due_date, state, mode, known_installment_amount, amortization_type
  )
  values (
    v_user_id, p_category_id, p_request_id, btrim(p_title), nullif(btrim(p_creditor_name), ''),
    nullif(btrim(p_description), ''), p_principal, p_interest_rate, p_rate_type,
    p_installment_count, p_start_date, p_first_due_date, 'active', p_mode, p_known_installment_amount,
    case when p_mode = 'CALCULATED' then 'FIXED'::public.amortization_type end
  )
  returning id into v_credit_id;

  for v_plan in
    select *
    from public.build_credit_schedule(
      p_mode, p_known_installment_amount, p_principal, p_interest_rate, p_rate_type, p_installment_count, p_first_due_date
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
  p_first_due_date date,
  p_mode public.credit_mode default 'CALCULATED',
  p_known_installment_amount numeric default null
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
  if p_mode is distinct from v_credit.mode then
    raise exception 'CREDIT_MODE_IMMUTABLE';
  end if;
  if p_mode = 'KNOWN' and (p_start_date is null or not isfinite(p_start_date)
      or p_start_date > public.current_business_date() + 366) then
    raise exception 'INVALID_START_DATE';
  end if;
  perform public.validate_credit_mode(p_mode, p_known_installment_amount, p_principal, p_interest_rate, p_rate_type, p_installment_count);
  if (p_mode = 'CALCULATED' and (not public.valid_money(p_principal) or p_principal <= 0))
     or p_installment_count is null or p_installment_count < 1 or p_installment_count > 360
     or p_first_due_date <= p_start_date then
    raise exception 'INVALID_CREDIT_DATA';
  end if;

  perform public.assert_category(v_user_id, p_category_id, 'CREDIT');

  perform public.validate_credit_schedule_dates(p_first_due_date, p_installment_count);

  delete from public.installments where credit_id = p_credit_id;

  update public.credits
  set title = btrim(p_title),
      creditor_name = nullif(btrim(p_creditor_name), ''),
      description = nullif(btrim(p_description), ''),
      category_id = p_category_id,
      principal_amount = p_principal,
      interest_rate = p_interest_rate,
      rate_type = p_rate_type,
      known_installment_amount = p_known_installment_amount,
      installment_count = p_installment_count,
      start_date = p_start_date,
      first_due_date = p_first_due_date,
      state = 'active'
  where id = p_credit_id;

  for v_plan in
    select *
    from public.build_credit_schedule(
      p_mode, p_known_installment_amount, p_principal, p_interest_rate, p_rate_type, p_installment_count, p_first_due_date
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

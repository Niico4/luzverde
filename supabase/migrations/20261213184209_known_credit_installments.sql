begin;

create type public.credit_mode as enum ('CALCULATED', 'KNOWN');

alter table public.credits
  add column mode public.credit_mode not null default 'CALCULATED',
  add column known_installment_amount numeric(14,2),
  alter column principal_amount drop not null,
  alter column interest_rate drop not null,
  alter column rate_type drop not null,
  alter column amortization_type drop not null,
  drop constraint credits_finite_amounts,
  add constraint credits_finite_amounts check (
    (principal_amount is null or public.valid_money(principal_amount)) and
    (settlement_total is null or public.valid_money(settlement_total))
  ),
  add constraint credits_terms_by_mode check (
    (mode = 'CALCULATED' and principal_amount is not null and interest_rate is not null
      and rate_type is not null and amortization_type is not null and known_installment_amount is null)
    or (mode = 'KNOWN' and principal_amount is null and interest_rate is null
      and rate_type is null and amortization_type is null
      and public.valid_money(known_installment_amount) and known_installment_amount > 0
      and public.valid_money(known_installment_amount * installment_count))
  );

alter table public.installments
  alter column principal_amount drop not null,
  alter column interest_amount drop not null,
  alter column remaining_balance drop not null,
  drop constraint installments_finite_positive_amounts,
  add constraint installments_finite_positive_amounts check (
    public.valid_money(total_amount) and total_amount > 0 and (
      (principal_amount is null and interest_amount is null and remaining_balance is null)
      or (public.valid_money(principal_amount) and public.valid_money(interest_amount)
        and public.valid_money(remaining_balance))
    )
  );

create or replace view public.credits_decimal with (security_invoker = true) as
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
    updated_at,
    mode,
    known_installment_amount::text as known_installment_amount
  from public.credits;

-- Validate raw values before NUMERIC(14,2) can round them on insert/update.
create function public.validate_credit_mode(
  p_mode public.credit_mode, p_known_installment_amount numeric, p_principal numeric,
  p_rate_percent numeric, p_rate_type public.rate_type, p_installments integer
) returns void language plpgsql immutable set search_path = public, pg_temp as $$
begin
  if p_mode = 'CALCULATED' and p_known_installment_amount is null then
    return;
  end if;
  if p_mode is distinct from 'KNOWN' or p_principal is not null
    or p_rate_percent is not null or p_rate_type is not null then
    raise exception 'INVALID_CREDIT_MODE_TERMS';
  end if;
  if p_installments is null or p_installments not between 1 and 360 then
    raise exception 'INVALID_INSTALLMENT_COUNT';
  end if;
  if not public.valid_money(p_known_installment_amount) or p_known_installment_amount <= 0
    or not public.valid_money(p_known_installment_amount * p_installments) then
    raise exception 'INVALID_KNOWN_CREDIT_AMOUNT';
  end if;
end;
$$;
revoke all on function public.validate_credit_mode(public.credit_mode, numeric, numeric, numeric, public.rate_type, integer)
  from public, anon, authenticated, service_role;

create function public.build_credit_schedule(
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
  if p_first_due_date is null or not isfinite(p_first_due_date) then
    raise exception 'INVALID_DATES';
  end if;
  return query select installment, public.add_months(p_first_due_date, installment - 1),
    null::numeric, null::numeric, p_known_installment_amount::numeric(14,2), null::numeric
  from generate_series(1, p_installments) as series(installment);
end;
$$;
revoke all on function public.build_credit_schedule(public.credit_mode, numeric, numeric, numeric, public.rate_type, integer, date)
  from public, anon, authenticated, service_role;

drop function public.create_credit(text, text, text, uuid, numeric, numeric, public.rate_type, integer, date, date, integer, date, uuid);
drop function public.update_credit(uuid, text, text, text, uuid, numeric, numeric, public.rate_type, integer, date, date);
drop function public.preview_credit_plan(text, text, public.rate_type, integer, date);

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

create function public.preview_credit_plan(
  p_principal text, p_rate_percent text, p_rate_type public.rate_type,
  p_installments integer, p_first_due_date date,
  p_mode public.credit_mode default 'CALCULATED',
  p_known_installment_amount text default null
) returns table (installment_amount text, total text, interest text)
language sql immutable security definer set search_path = public, pg_temp as $$
  select max(total_amount) filter (where installment_number = 1)::text,
    sum(total_amount)::text, sum(interest_amount)::text
  from public.build_credit_schedule(p_mode, p_known_installment_amount::numeric,
    p_principal::numeric, p_rate_percent::numeric, p_rate_type, p_installments, p_first_due_date);
$$;

revoke all on function public.create_credit(text, text, text, uuid, numeric, numeric, public.rate_type, integer, date, date, integer, date, uuid, public.credit_mode, numeric)
  from public, anon, authenticated, service_role;
grant execute on function public.create_credit(text, text, text, uuid, numeric, numeric, public.rate_type, integer, date, date, integer, date, uuid, public.credit_mode, numeric) to authenticated;
revoke all on function public.update_credit(uuid, text, text, text, uuid, numeric, numeric, public.rate_type, integer, date, date, public.credit_mode, numeric)
  from public, anon, authenticated, service_role;
grant execute on function public.update_credit(uuid, text, text, text, uuid, numeric, numeric, public.rate_type, integer, date, date, public.credit_mode, numeric) to authenticated;
revoke all on function public.preview_credit_plan(text, text, public.rate_type, integer, date, public.credit_mode, text)
  from public, anon, authenticated, service_role;
grant execute on function public.preview_credit_plan(text, text, public.rate_type, integer, date, public.credit_mode, text) to authenticated;

create or replace function public.get_credit_settlement_quote(p_credit_id uuid)
returns table (principal_remaining text, contractual_remaining text)
language sql stable security invoker set search_path = public, pg_temp as $$
  select case when bool_or(c.mode = 'KNOWN') then null else coalesce(sum(i.principal_amount), 0)::text end,
    coalesce(sum(i.total_amount), 0)::text
  from public.credits c
  left join public.installments i on i.credit_id = c.id and c.state = 'active'
    and i.state in ('pending', 'overdue')
  where c.id = p_credit_id and c.user_id = auth.uid();
$$;

commit;

-- Credits and installments: creation, edition, deletion, payment and settlement.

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
begin
  select id into v_existing
  from public.credits
  where user_id = v_user_id and request_id = p_request_id;
  if v_existing is not null then
    return v_existing;
  end if;

  if p_title is null or char_length(btrim(p_title)) = 0 then
    raise exception 'TITLE_REQUIRED';
  end if;
  if p_principal is null or p_principal <= 0 then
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
  if p_principal is null or p_principal <= 0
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
    jsonb_build_object('principal', p_principal, 'installments', p_installment_count)
  );

  return p_credit_id;
end;
$$;

create or replace function public.delete_credit(p_credit_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := public.require_user_id();
  v_state public.credit_state;
begin
  select state into v_state
  from public.credits
  where id = p_credit_id and user_id = v_user_id
  for update;

  if not found then
    raise exception 'CREDIT_NOT_FOUND';
  end if;
  if v_state <> 'active' then
    raise exception 'CREDIT_NOT_DELETABLE';
  end if;
  if exists (
    select 1 from public.payments p
    join public.installments i on i.id = p.installment_id
    where i.credit_id = p_credit_id
    union all
    select 1 from public.payments p where p.credit_id = p_credit_id
  ) then
    raise exception 'CREDIT_HAS_PAYMENTS';
  end if;

  perform public.record_financial_event(
    v_user_id, 'CREDIT_DELETED', 'credit', p_credit_id, '{}'::jsonb
  );

  delete from public.credits where id = p_credit_id;
end;
$$;

create or replace function public.get_credit_settlement_quote(p_credit_id uuid)
returns numeric
language sql
stable
as $$
  select coalesce(sum(i.total_amount), 0)::numeric(14, 2)
  from public.installments i
  join public.credits c on c.id = i.credit_id
  where i.credit_id = p_credit_id
    and c.user_id = auth.uid()
    and c.state = 'active'
    and i.state in ('pending', 'overdue');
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
begin
  select * into v_payment
  from public.payments
  where user_id = v_user_id and idempotency_key = p_idempotency_key;

  if found then
    if v_payment.installment_id = p_installment_id then
      return v_payment.id;
    end if;
    raise exception 'IDEMPOTENCY_KEY_REUSED';
  end if;

  select * into v_installment
  from public.installments
  where id = p_installment_id and user_id = v_user_id
  for update;

  if not found then
    raise exception 'INSTALLMENT_NOT_FOUND';
  end if;

  select * into v_payment
  from public.payments
  where user_id = v_user_id and idempotency_key = p_idempotency_key;

  if found then
    if v_payment.installment_id = p_installment_id then
      return v_payment.id;
    end if;
    raise exception 'IDEMPOTENCY_KEY_REUSED';
  end if;

  if v_installment.state not in ('pending', 'overdue') then
    raise exception 'INSTALLMENT_NOT_PAYABLE';
  end if;

  select * into v_credit
  from public.credits
  where id = v_installment.credit_id
  for update;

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

  return v_payment_id;
end;
$$;

create or replace function public.settle_credit(
  p_credit_id uuid,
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
  v_credit public.credits%rowtype;
  v_total numeric(14, 2);
  v_payment public.payments%rowtype;
  v_payment_id uuid;
begin
  select * into v_credit
  from public.credits
  where id = p_credit_id and user_id = v_user_id
  for update;

  if not found then
    raise exception 'CREDIT_NOT_FOUND';
  end if;

  select * into v_payment
  from public.payments
  where user_id = v_user_id and idempotency_key = p_idempotency_key;

  if found then
    if v_payment.credit_id = p_credit_id then
      return v_payment.id;
    end if;
    raise exception 'IDEMPOTENCY_KEY_REUSED';
  end if;

  if v_credit.state <> 'active' then
    raise exception 'CREDIT_NOT_ACTIVE';
  end if;

  select coalesce(sum(total_amount), 0)::numeric(14, 2)
  into v_total
  from public.installments
  where credit_id = p_credit_id and state in ('pending', 'overdue');

  if v_total <= 0 then
    raise exception 'CREDIT_HAS_NO_PENDING_BALANCE';
  end if;

  insert into public.payments (
    user_id, credit_id, idempotency_key, amount, paid_at, business_date
  )
  values (v_user_id, p_credit_id, p_idempotency_key, v_total, now(), v_today)
  returning id into v_payment_id;

  update public.installments
  set state = case when state = 'overdue' then 'paid_late'::public.installment_state else 'paid'::public.installment_state end,
      paid_at = now(),
      paid_business_date = v_today
  where credit_id = p_credit_id and state in ('pending', 'overdue');

  update public.credits
  set state = 'liquidated',
      settled_at = now(),
      settlement_total = v_total
  where id = p_credit_id;

  perform public.record_financial_event(
    v_user_id, 'CREDIT_SETTLED', 'credit', p_credit_id,
    jsonb_build_object('amount', v_total, 'business_date', v_today)
  );

  return v_payment_id;
end;
$$;

revoke all on function public.create_credit(
  text, text, text, uuid, numeric, numeric, public.rate_type, integer, date, date, integer, date, uuid
) from public, anon, authenticated;
revoke all on function public.update_credit(
  uuid, text, text, text, uuid, numeric, numeric, public.rate_type, integer, date, date
) from public, anon, authenticated;
revoke all on function public.delete_credit(uuid) from public, anon, authenticated;
revoke all on function public.get_credit_settlement_quote(uuid) from public, anon, authenticated;
revoke all on function public.pay_installment(uuid, uuid) from public, anon, authenticated;
revoke all on function public.settle_credit(uuid, uuid) from public, anon, authenticated;

grant execute on function public.create_credit(
  text, text, text, uuid, numeric, numeric, public.rate_type, integer, date, date, integer, date, uuid
) to authenticated;
grant execute on function public.update_credit(
  uuid, text, text, text, uuid, numeric, numeric, public.rate_type, integer, date, date
) to authenticated;
grant execute on function public.delete_credit(uuid) to authenticated;
grant execute on function public.get_credit_settlement_quote(uuid) to authenticated;
grant execute on function public.pay_installment(uuid, uuid) to authenticated;
grant execute on function public.settle_credit(uuid, uuid) to authenticated;

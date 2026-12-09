-- Simple accounts: creation, edition, payments, rescheduling and deletion.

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
begin
  select id into v_existing
  from public.simple_accounts
  where user_id = v_user_id and request_id = p_request_id;
  if v_existing is not null then
    return v_existing;
  end if;

  if p_title is null or char_length(btrim(p_title)) = 0 then
    raise exception 'TITLE_REQUIRED';
  end if;
  if p_amount is null or p_amount <= 0 then
    raise exception 'INVALID_AMOUNT';
  end if;
  if p_due_date is null then
    raise exception 'INVALID_DUE_DATE';
  end if;
  if p_type is null then
    raise exception 'TYPE_REQUIRED';
  end if;
  if v_paid < 0 or v_paid > p_amount then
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

  return v_account_id;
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
  if p_amount is null or p_amount <= 0 or p_due_date is null then
    raise exception 'INVALID_SIMPLE_ACCOUNT_DATA';
  end if;
  if p_due_date <> v_account.initial_due_date and exists (
    select 1 from public.rescheduling_records where simple_account_id = p_account_id
  ) then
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
      initial_due_date = p_due_date,
      due_date = p_due_date,
      state = v_new_state
  where id = p_account_id;

  perform public.record_financial_event(
    v_user_id, 'SIMPLE_ACCOUNT_UPDATED', 'simple_account', p_account_id,
    jsonb_build_object('amount', p_amount)
  );

  return p_account_id;
end;
$$;

create or replace function public.delete_simple_account(p_account_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := public.require_user_id();
  v_account public.simple_accounts%rowtype;
begin
  select * into v_account
  from public.simple_accounts
  where id = p_account_id and user_id = v_user_id
  for update;

  if not found then
    raise exception 'SIMPLE_ACCOUNT_NOT_FOUND';
  end if;
  if v_account.state = 'paid' or exists (
    select 1 from public.payments where simple_account_id = p_account_id
  ) then
    raise exception 'SIMPLE_ACCOUNT_HAS_PAYMENTS';
  end if;

  perform public.record_financial_event(
    v_user_id, 'SIMPLE_ACCOUNT_DELETED', 'simple_account', p_account_id, '{}'::jsonb
  );

  delete from public.simple_accounts where id = p_account_id;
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
begin
  select * into v_payment
  from public.payments
  where user_id = v_user_id and idempotency_key = p_idempotency_key;

  if found then
    if v_payment.simple_account_id = p_account_id then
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

  select * into v_payment
  from public.payments
  where user_id = v_user_id and idempotency_key = p_idempotency_key;

  if found then
    if v_payment.simple_account_id = p_account_id then
      return v_payment.id;
    end if;
    raise exception 'IDEMPOTENCY_KEY_REUSED';
  end if;

  if v_account.state = 'paid' then
    raise exception 'SIMPLE_ACCOUNT_ALREADY_PAID';
  end if;
  if p_amount is null or p_amount <= 0 then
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
begin
  select id into v_record_id
  from public.rescheduling_records
  where simple_account_id = p_account_id
    and user_id = v_user_id
    and request_id = p_request_id;

  if v_record_id is not null then
    return v_record_id;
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

  return v_record_id;
end;
$$;

revoke all on function public.create_simple_account(
  text, text, text, uuid, public.simple_account_type, numeric, date, numeric, date, uuid
) from public, anon, authenticated;
revoke all on function public.update_simple_account(
  uuid, text, text, text, uuid, public.simple_account_type, numeric, date
) from public, anon, authenticated;
revoke all on function public.delete_simple_account(uuid) from public, anon, authenticated;
revoke all on function public.pay_simple_account(uuid, numeric, uuid) from public, anon, authenticated;
revoke all on function public.reschedule_simple_account(uuid, date, text, uuid) from public, anon, authenticated;

grant execute on function public.create_simple_account(
  text, text, text, uuid, public.simple_account_type, numeric, date, numeric, date, uuid
) to authenticated;
grant execute on function public.update_simple_account(
  uuid, text, text, text, uuid, public.simple_account_type, numeric, date
) to authenticated;
grant execute on function public.delete_simple_account(uuid) to authenticated;
grant execute on function public.pay_simple_account(uuid, numeric, uuid) to authenticated;
grant execute on function public.reschedule_simple_account(uuid, date, text, uuid) to authenticated;

-- Incomes: unique and recurring series, reception and deletion consistency.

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
begin
  select id into v_existing
  from public.incomes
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

  return v_income_id;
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
  if v_income.state = 'received' and not p_confirm_received then
    raise exception 'RECEIVED_INCOME_REQUIRES_CONFIRMATION';
  end if;
  if p_amount is null or p_amount <= 0 or p_scheduled_date is null then
    raise exception 'INVALID_INCOME_DATA';
  end if;
  if p_is_recurring and p_frequency is null then
    raise exception 'FREQUENCY_REQUIRED';
  end if;
  if not p_is_recurring and p_frequency is not null then
    raise exception 'FREQUENCY_NOT_ALLOWED';
  end if;

  perform public.assert_category(v_user_id, p_category_id, 'INCOME');

  v_received_business_date := case
    when v_income.state = 'received' then p_scheduled_date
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
      'received', v_income.state = 'received'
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
  if v_income.state = 'received' and not p_confirm_received then
    raise exception 'RECEIVED_INCOME_REQUIRES_CONFIRMATION';
  end if;

  -- Deleting a recurring series removes its future pending occurrences but
  -- preserves historical occurrences as independent incomes.
  if v_income.is_recurring and v_income.parent_recurring_id is null then
    delete from public.incomes
    where parent_recurring_id = p_income_id
      and state = 'pending'
      and scheduled_date >= v_today;

    update public.incomes
    set parent_recurring_id = null
    where parent_recurring_id = p_income_id;
  end if;

  perform public.record_financial_event(
    v_user_id, 'INCOME_DELETED', 'income', p_income_id,
    jsonb_build_object('amount', v_income.amount, 'received', v_income.state = 'received')
  );

  delete from public.incomes where id = p_income_id;
end;
$$;

create or replace function public.receive_income(p_income_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := public.require_user_id();
  v_income public.incomes%rowtype;
  v_today date := public.current_business_date();
begin
  select * into v_income
  from public.incomes
  where id = p_income_id and user_id = v_user_id
  for update;

  if not found then
    raise exception 'INCOME_NOT_FOUND';
  end if;

  if v_income.state = 'received' then
    return p_income_id;
  end if;

  update public.incomes
  set state = 'received',
      received_at = now(),
      received_business_date = v_today
  where id = p_income_id;

  perform public.record_financial_event(
    v_user_id, 'INCOME_RECEIVED', 'income', p_income_id,
    jsonb_build_object('amount', v_income.amount, 'business_date', v_today)
  );

  return p_income_id;
end;
$$;

revoke all on function public.create_income(
  text, text, uuid, numeric, date, boolean, public.recurring_frequency, boolean, uuid
) from public, anon, authenticated;
revoke all on function public.update_income(
  uuid, text, text, uuid, numeric, date, boolean, public.recurring_frequency, boolean
) from public, anon, authenticated;
revoke all on function public.delete_income(uuid, boolean) from public, anon, authenticated;
revoke all on function public.receive_income(uuid) from public, anon, authenticated;

grant execute on function public.create_income(
  text, text, uuid, numeric, date, boolean, public.recurring_frequency, boolean, uuid
) to authenticated;
grant execute on function public.update_income(
  uuid, text, text, uuid, numeric, date, boolean, public.recurring_frequency, boolean
) to authenticated;
grant execute on function public.delete_income(uuid, boolean) to authenticated;
grant execute on function public.receive_income(uuid) to authenticated;

create or replace function public.update_income(
  p_income_id uuid,
  p_title text,
  p_description text,
  p_category_id uuid,
  p_amount numeric,
  p_scheduled_date date,
  p_is_recurring boolean,
  p_frequency public.recurring_frequency,
  p_expected_revision text,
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
begin
  if p_expected_revision is null or p_expected_revision !~ '^[1-9][0-9]{0,18}$' then
    raise exception 'INVALID_INCOME_DATA';
  end if;

  select * into v_income from public.incomes
  where id = p_income_id and user_id = v_user_id for update;
  if not found then raise exception 'INCOME_NOT_FOUND'; end if;
  if v_income.edit_revision::text is distinct from p_expected_revision then
    raise exception 'INCOME_EDIT_CONFLICT';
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

  if row(btrim(p_title), nullif(btrim(p_description), ''),
      p_category_id, p_amount, p_scheduled_date)
    is not distinct from row(v_income.title, v_income.description,
      v_income.category_id, v_income.amount, v_income.scheduled_date) then
    return p_income_id;
  end if;

  update public.incomes
  set title = btrim(p_title),
      description = nullif(btrim(p_description), ''),
      category_id = p_category_id,
      amount = p_amount,
      scheduled_date = p_scheduled_date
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

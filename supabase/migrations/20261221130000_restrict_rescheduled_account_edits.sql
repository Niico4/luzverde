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
  v_has_reschedules boolean;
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

  select exists (
    select 1 from public.rescheduling_records where simple_account_id = p_account_id
  ) into v_has_reschedules;

  if v_has_reschedules and (p_type is distinct from v_account.type
      or p_amount is distinct from v_account.initial_amount) then
    raise exception 'RESCHEDULED_ACCOUNT_TERMS_IMMUTABLE';
  end if;

  perform public.assert_category(v_user_id, p_category_id, 'SIMPLE_ACCOUNT');

  update public.simple_accounts
  set title = btrim(p_title),
      description = nullif(btrim(p_description), ''),
      counterparty_name = nullif(btrim(p_counterparty_name), ''),
      category_id = p_category_id,
      type = p_type,
      initial_amount = p_amount,
      remaining_balance = case when v_has_reschedules then v_account.remaining_balance else p_amount end,
      state = case
        when v_has_reschedules then v_account.state
        when p_due_date < v_today then 'overdue'::public.simple_account_state
        else 'pending'::public.simple_account_state
      end
  where id = p_account_id;

  perform public.record_financial_event(
    v_user_id, 'SIMPLE_ACCOUNT_UPDATED', 'simple_account', p_account_id,
    jsonb_build_object('amount', p_amount)
  );

  return p_account_id;
end;
$$;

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
  v_schedule_changed boolean;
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

  -- Compare the generator inputs under the credit lock. Mode is immutable
  -- and the schedule is anchored to the first due date, not the start date.
  v_schedule_changed := row(p_known_installment_amount, p_principal,
    p_interest_rate, p_rate_type, p_installment_count, p_first_due_date)
    is distinct from row(v_credit.known_installment_amount, v_credit.principal_amount,
    v_credit.interest_rate, v_credit.rate_type, v_credit.installment_count, v_credit.first_due_date);

  if v_schedule_changed then
    delete from public.installments where credit_id = p_credit_id;
  end if;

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

  if v_schedule_changed then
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
  end if;

  perform public.record_financial_event(
    v_user_id, 'CREDIT_UPDATED', 'credit', p_credit_id,
    jsonb_build_object('principal', p_principal, 'installments', p_installment_count,
      'previous_start_date', v_credit.start_date, 'start_date', p_start_date,
      'previous_first_due_date', v_credit.first_due_date, 'first_due_date', p_first_due_date)
  );

  return p_credit_id;
end;
$$;

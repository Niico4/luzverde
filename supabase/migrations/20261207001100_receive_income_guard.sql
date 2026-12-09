-- Business rule fix: an income scheduled in the future cannot be marked as
-- received before its scheduled date. The UI already prevents it, but the RPC
-- must enforce the same rule for every client.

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

  if v_income.scheduled_date > v_today then
    raise exception 'FUTURE_INCOME_CANNOT_BE_RECEIVED';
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

revoke all on function public.receive_income(uuid) from public, anon, authenticated;
grant execute on function public.receive_income(uuid) to authenticated;

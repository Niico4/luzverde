-- Remove the unchecked entry point in the same migration as its replacement.
drop function public.receive_income(uuid);

create function public.receive_income(
  p_income_id uuid,
  p_expected_amount text,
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
  v_income public.incomes%rowtype;
  v_expected numeric;
  v_parameters jsonb;
  v_replay uuid;
begin
  if p_income_id is null then
    raise exception 'INCOME_NOT_FOUND';
  end if;
  if p_expected_amount is null or p_expected_amount !~ '^[0-9]+(\.[0-9]{1,2})?$' then
    raise exception 'INVALID_AMOUNT';
  end if;
  -- Strip leading zeros and bound the cast before reading an untrusted numeric.
  p_expected_amount := ltrim(p_expected_amount, '0');
  if p_expected_amount = '' or char_length(split_part(p_expected_amount, '.', 1)) > 12 then
    raise exception 'INVALID_AMOUNT';
  end if;
  v_expected := p_expected_amount::numeric;
  if not public.valid_money(v_expected) or v_expected <= 0 then
    raise exception 'INVALID_AMOUNT';
  end if;

  v_parameters := jsonb_build_array(p_income_id, v_expected);
  v_replay := public.find_financial_request(
    v_user_id, p_idempotency_key, 'receive_income', v_parameters
  );
  if v_replay is not null then return v_replay; end if;

  select * into v_income from public.incomes
  where id = p_income_id and user_id = v_user_id for update;
  if not found then raise exception 'INCOME_NOT_FOUND'; end if;
  if v_income.state = 'received' then raise exception 'INCOME_ALREADY_RECEIVED'; end if;
  if v_income.scheduled_date > v_today then
    raise exception 'FUTURE_INCOME_CANNOT_BE_RECEIVED';
  end if;
  if v_income.amount is distinct from v_expected then
    raise exception 'INCOME_AMOUNT_CHANGED';
  end if;

  update public.incomes
  set state = 'received', received_at = now(), received_business_date = v_today
  where id = p_income_id;

  perform public.record_financial_event(
    v_user_id, 'INCOME_RECEIVED', 'income', p_income_id,
    jsonb_build_object('amount', v_income.amount, 'business_date', v_today)
  );
  insert into public.financial_requests (user_id, request_id, operation, parameters, result_id)
  values (v_user_id, p_idempotency_key, 'receive_income', v_parameters, p_income_id);
  return p_income_id;
end;
$$;

revoke all on function public.receive_income(uuid, text, uuid) from public, anon, authenticated, service_role;
grant execute on function public.receive_income(uuid, text, uuid) to authenticated;

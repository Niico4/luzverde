-- An already committed request may replay with its original revision. Preserve
-- the established idempotency receipt parameters across this signature change.
drop function public.reschedule_simple_account(uuid, date, text, uuid);

create function public.reschedule_simple_account(
  p_account_id uuid,
  p_new_due_date date,
  p_reason text,
  p_expected_revision text,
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
  v_parameters jsonb := jsonb_build_array(p_account_id, p_new_due_date, nullif(btrim(p_reason), ''));
  v_replay uuid;
begin
  if p_expected_revision is null or p_expected_revision !~ '^[1-9][0-9]{0,18}$' then
    raise exception 'INVALID_SIMPLE_ACCOUNT_DATA';
  end if;

  -- A retry of the same successful request does not reprogram a second time.
  v_replay := public.find_financial_request(
    v_user_id, p_request_id, 'reschedule_simple_account', v_parameters);
  if v_replay is not null then return v_replay; end if;
  select id into v_record_id from public.rescheduling_records
  where simple_account_id = p_account_id and user_id = v_user_id
    and request_id = p_request_id;
  if v_record_id is not null then
    raise exception 'LEGACY_IDEMPOTENCY_KEY_REUSED';
  end if;

  select * into v_account from public.simple_accounts
  where id = p_account_id and user_id = v_user_id for update;
  if not found then raise exception 'SIMPLE_ACCOUNT_NOT_FOUND'; end if;
  if v_account.edit_revision::text is distinct from p_expected_revision then
    raise exception 'SIMPLE_ACCOUNT_RESCHEDULE_CONFLICT';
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
  -- Keep the existing rejection: an unchanged date is not a reprogramming.
  if p_new_due_date = v_account.due_date then
    raise exception 'NEW_DUE_DATE_MUST_DIFFER';
  end if;

  insert into public.rescheduling_records (
    simple_account_id, user_id, request_id, reason, previous_state,
    previous_due_date, new_due_date
  ) values (
    p_account_id, v_user_id, p_request_id, nullif(btrim(p_reason), ''),
    v_account.state, v_account.due_date, p_new_due_date
  ) returning id into v_record_id;

  update public.simple_accounts
  set due_date = p_new_due_date, state = 'rescheduled'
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

  insert into public.financial_requests (user_id, request_id, operation, parameters, result_id)
  values (v_user_id, p_request_id, 'reschedule_simple_account', v_parameters, v_record_id);
  return v_record_id;
end;
$$;

revoke all on function public.reschedule_simple_account(uuid, date, text, text, uuid)
  from public, anon, authenticated, service_role;
grant execute on function public.reschedule_simple_account(uuid, date, text, text, uuid)
  to authenticated;

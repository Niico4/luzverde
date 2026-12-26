-- Deleting an income must name the exact revision the user confirmed.
drop function public.delete_income(uuid, boolean);

create function public.delete_income(
  p_income_id uuid,
  p_expected_revision text,
  p_confirm_received boolean default false
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user uuid := public.require_user_id();
  v_income public.incomes%rowtype;
begin
  if p_expected_revision is null or p_expected_revision !~ '^[1-9][0-9]{0,18}$' then
    raise exception 'INVALID_INCOME_DATA';
  end if;

  select * into v_income from public.incomes
  where id = p_income_id and user_id = v_user for update;
  if not found then raise exception 'INCOME_NOT_FOUND'; end if;
  if v_income.edit_revision::text is distinct from p_expected_revision then
    raise exception 'INCOME_DELETE_CONFLICT';
  end if;
  if v_income.is_recurring and v_income.parent_recurring_id is null then
    raise exception 'END_INCOME_RECURRENCE_FIRST';
  end if;
  if v_income.state = 'received' and p_confirm_received is distinct from true then
    raise exception 'RECEIVED_INCOME_REQUIRES_CONFIRMATION';
  end if;

  perform public.record_financial_event(v_user, 'INCOME_DELETED', 'income', p_income_id,
    jsonb_build_object('amount', v_income.amount, 'received', v_income.state = 'received',
      'scheduled_date', v_income.scheduled_date,
      'received_business_date', v_income.received_business_date,
      'edit_revision', v_income.edit_revision::text));
  delete from public.incomes where id = p_income_id;
end;
$$;

revoke all on function public.delete_income(uuid, text, boolean)
  from public, anon, authenticated, service_role;
grant execute on function public.delete_income(uuid, text, boolean)
  to authenticated;

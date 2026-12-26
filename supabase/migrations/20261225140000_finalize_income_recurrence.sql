-- PostgreSQL requires replacing the function to change its return type.
drop function public.end_income_recurrence(uuid);

create function public.end_income_recurrence(p_income_id uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_user uuid := public.require_user_id();
  v_today date := public.current_business_date();
  v_income public.incomes%rowtype;
  v_root_deleted boolean;
  v_removed jsonb;
  v_preserved jsonb;
begin
  select * into v_income from public.incomes
  where id = p_income_id and user_id = v_user for update;

  if not found then
    -- This statement sees the committed event if another closer deleted the
    -- root while this call waited for its row lock.
    if exists (
      select from public.financial_events
      where user_id = v_user and entity_id = p_income_id and entity_type = 'income'
        and event_type = 'INCOME_UPDATED' and details @> '{"recurrence_ended":true}'
    ) then
      return jsonb_build_object('root_deleted', true, 'already_finalized', true);
    end if;
    raise exception 'INCOME_NOT_FOUND';
  end if;
  if v_income.recurrence_ended_at is not null then
    return jsonb_build_object('root_deleted', false, 'already_finalized', true);
  end if;
  if not v_income.is_recurring or v_income.parent_recurring_id is not null then
    raise exception 'INCOME_NOT_RECURRING_ROOT';
  end if;

  v_root_deleted := v_income.state = 'pending' and v_income.scheduled_date > v_today;

  -- Match the generator's root lock and classify only after locking children.
  perform 1 from public.incomes
  where parent_recurring_id = p_income_id and user_id = v_user
  order by id for update;

  with removed as (
    delete from public.incomes
    where parent_recurring_id = p_income_id and user_id = v_user
      and state = 'pending' and scheduled_date >= v_today
    returning id, scheduled_date, generated_period, amount::text as amount
  )
  select coalesce(jsonb_agg(to_jsonb(removed) order by id), '[]'::jsonb)
    into v_removed from removed;

  with preserved as (
    update public.incomes
    set parent_recurring_id = null, is_recurring = false, recurring_frequency = null
    where parent_recurring_id = p_income_id and user_id = v_user
    returning id
  )
  select coalesce(jsonb_agg(id order by id), '[]'::jsonb)
    into v_preserved from preserved;

  perform public.record_financial_event(v_user, 'INCOME_UPDATED', 'income', p_income_id,
    jsonb_build_object(
      'recurrence_ended', true,
      'business_date', v_today,
      'root_deleted', v_root_deleted,
      'root_scheduled_date', v_income.scheduled_date,
      'root_amount', v_income.amount::text,
      'removed_occurrences', v_removed,
      'preserved_occurrence_ids', v_preserved
    ));

  if v_root_deleted then
    delete from public.incomes where id = p_income_id;
  else
    update public.incomes
    set is_recurring = false, recurring_frequency = null, recurrence_ended_at = now()
    where id = p_income_id;
  end if;

  return jsonb_build_object('root_deleted', v_root_deleted, 'already_finalized', false);
end;
$$;
revoke all on function public.end_income_recurrence(uuid) from public, anon, authenticated, service_role;
grant execute on function public.end_income_recurrence(uuid) to authenticated;

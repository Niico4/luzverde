-- Only existing privileged maintenance entry points may call this helper.
create function public.mark_financial_overdue(p_today date, p_user_id uuid)
returns table (installments_overdue integer, accounts_overdue integer)
language plpgsql security invoker set search_path = public, pg_temp as $$
begin
  update public.installments i
  set state = 'overdue'
  from public.credits c
  where i.credit_id = c.id
    and (p_user_id is null or i.user_id = p_user_id)
    and i.state = 'pending'
    and i.due_date < p_today
    and c.state = 'active';
  get diagnostics installments_overdue = row_count;

  update public.simple_accounts
  set state = 'overdue'
  where (p_user_id is null or user_id = p_user_id)
    and state in ('pending', 'rescheduled')
    and due_date < p_today
    and remaining_balance > 0;
  get diagnostics accounts_overdue = row_count;

  return next;
end;
$$;
revoke all on function public.mark_financial_overdue(date, uuid) from public, anon, authenticated, service_role;

create or replace function public.refresh_my_financial_state()
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := public.require_user_id();
  v_today date := public.current_business_date();
  v_installments integer := 0;
  v_accounts integer := 0;
  v_incomes integer := 0;
  v_notifications integer := 0;
begin
  select installments_overdue, accounts_overdue into v_installments, v_accounts
  from public.mark_financial_overdue(v_today, v_user_id);

  v_incomes := public.generate_recurring_incomes(v_today, 14, v_user_id);
  v_notifications := public.generate_due_notifications(v_today, v_user_id);

  return jsonb_build_object(
    'installments_overdue', v_installments,
    'accounts_overdue', v_accounts,
    'incomes_generated', v_incomes,
    'notifications_created', v_notifications
  );
end;
$$;

create or replace function public.run_daily_maintenance(
  p_today date default null,
  p_horizon_days integer default 30
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_today date := coalesce(p_today, public.current_business_date());
  v_run_id uuid;
  v_installments integer := 0;
  v_accounts integer := 0;
  v_incomes integer := 0;
  v_notifications integer := 0;
  v_summary jsonb;
begin
  insert into public.automation_runs (run_date, status)
  values (v_today, 'running')
  returning id into v_run_id;

  begin
    select installments_overdue, accounts_overdue into v_installments, v_accounts
    from public.mark_financial_overdue(v_today, null);

    v_incomes := public.generate_recurring_incomes(v_today, p_horizon_days, null);
    v_notifications := public.generate_due_notifications(v_today, null);

    v_summary := jsonb_build_object(
      'date', v_today,
      'installments_overdue', v_installments,
      'accounts_overdue', v_accounts,
      'incomes_generated', v_incomes,
      'notifications_created', v_notifications
    );

    update public.automation_runs
    set status = 'success',
        summary = v_summary,
        finished_at = now()
    where id = v_run_id;

    return v_summary;
  exception when others then
    update public.automation_runs
    set status = 'failed',
        error = sqlerrm,
        summary = jsonb_build_object('date', v_today),
        finished_at = now()
    where id = v_run_id;
    raise;
  end;
end;
$$;

-- Income screens need their own rows and category labels, not the full ledger.
create function public.get_income_snapshot()
returns jsonb language sql stable security invoker set search_path = public, pg_temp as $$
  select jsonb_build_object(
    'today', public.current_business_date(),
    'categories', coalesce((select jsonb_agg(c) from public.categories c where c.entity_scope = 'INCOME'), '[]'),
    'incomes', coalesce((select jsonb_agg(i order by scheduled_date desc, id) from public.incomes_decimal i), '[]')
  );
$$;
revoke all on function public.get_income_snapshot() from public, anon, authenticated;
grant execute on function public.get_income_snapshot() to authenticated;

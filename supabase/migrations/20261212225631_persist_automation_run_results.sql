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
  v_installments integer;
  v_accounts integer;
  v_incomes integer;
  v_notifications integer;
  v_phase text := 'overdue';
  v_sqlstate text;
  v_status text;
  v_summary jsonb;
begin
  insert into public.automation_runs (run_date, status, started_at)
  values (v_today, 'running', clock_timestamp())
  returning id into v_run_id;

  begin
    select installments_overdue, accounts_overdue into v_installments, v_accounts
    from public.mark_financial_overdue(v_today, null);

    v_phase := 'recurrence';
    v_incomes := public.generate_recurring_incomes(v_today, p_horizon_days, null);

    v_phase := 'notifications';
    v_notifications := public.generate_due_notifications(v_today, null);
  exception when others then
    get stacked diagnostics v_sqlstate = returned_sqlstate;
  end;

  -- The inner block has rolled back on failure; its counters may not reflect
  -- durable work. Finalize the run in the outer transaction, without rethrowing.
  if v_sqlstate is null then
    v_status := 'success';
    v_summary := jsonb_build_object(
      'date', v_today,
      'installments_overdue', v_installments,
      'accounts_overdue', v_accounts,
      'incomes_generated', v_incomes,
      'notifications_created', v_notifications
    );
  else
    v_status := 'failed';
    v_summary := jsonb_build_object(
      'date', v_today,
      'phase', v_phase,
      'sqlstate', v_sqlstate
    );
  end if;

  update public.automation_runs
  set status = v_status,
      error = case when v_status = 'failed' then 'MAINTENANCE_FAILED' end,
      summary = v_summary,
      finished_at = clock_timestamp()
  where id = v_run_id
  returning id into strict v_run_id;

  if v_status = 'failed' then
    return jsonb_build_object(
      'status', v_status,
      'run_id', v_run_id,
      'date', v_today,
      'code', 'MAINTENANCE_FAILED'
    );
  end if;

  return v_summary || jsonb_build_object('status', v_status, 'run_id', v_run_id);
end;
$$;

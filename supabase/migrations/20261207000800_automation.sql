-- Automation: overdue transitions, recurring income generation and reminders.
-- All routines are idempotent and safe to re-run.

create or replace function public.generate_recurring_incomes(
  p_today date,
  p_horizon_days integer default 30,
  p_user_id uuid default null
)
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_root public.incomes%rowtype;
  v_max date;
  v_last date;
  v_next date;
  v_new_id uuid;
  v_count integer := 0;
  v_iterations integer;
  v_horizon integer := greatest(0, least(coalesce(p_horizon_days, 30), 90));
begin
  for v_root in
    select *
    from public.incomes
    where is_recurring
      and parent_recurring_id is null
      and (p_user_id is null or user_id = p_user_id)
  loop
    select max(scheduled_date) into v_max
    from public.incomes
    where parent_recurring_id = v_root.id;

    v_last := greatest(
      v_root.scheduled_date,
      coalesce(v_max, v_root.scheduled_date),
      coalesce(v_root.generated_through, v_root.scheduled_date)
    );
    v_next := public.next_occurrence(v_last, v_root.recurring_frequency);
    v_iterations := 0;

    while v_next <= p_today + v_horizon and v_iterations < 500 loop
      insert into public.incomes (
        user_id, category_id, title, description, amount, is_recurring,
        recurring_frequency, parent_recurring_id, scheduled_date, state
      )
      values (
        v_root.user_id, v_root.category_id, v_root.title, v_root.description,
        v_root.amount, true, v_root.recurring_frequency, v_root.id, v_next, 'pending'
      )
      on conflict do nothing
      returning id into v_new_id;

      if v_new_id is not null then
        v_count := v_count + 1;
        perform public.record_financial_event(
          v_root.user_id, 'INCOME_GENERATED', 'income', v_new_id,
          jsonb_build_object(
            'parent_recurring_id', v_root.id,
            'scheduled_date', v_next,
            'amount', v_root.amount
          )
        );
        v_new_id := null;
      end if;

      v_last := v_next;
      v_next := public.next_occurrence(v_last, v_root.recurring_frequency);
      v_iterations := v_iterations + 1;
    end loop;

    update public.incomes
    set generated_through = greatest(coalesce(generated_through, scheduled_date), v_last),
        last_generated_at = now()
    where id = v_root.id;
  end loop;

  return v_count;
end;
$$;

create or replace function public.generate_due_notifications(
  p_today date,
  p_user_id uuid default null
)
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_count integer := 0;
  v_rows integer;
begin
  -- Installments: due soon
  insert into public.notifications (
    user_id, installment_id, notification_type, title, message, details
  )
  select
    i.user_id, i.id, 'DUE_SOON',
    'Pago próximo a vencer',
    'Tienes una cuota de crédito que vence pronto.',
    jsonb_build_object(
      'credit_id', c.id, 'credit_title', c.title, 'amount', i.total_amount,
      'due_date', i.due_date, 'installment_number', i.installment_number,
      'installment_count', c.installment_count, 'direction', 'OUTFLOW'
    )
  from public.installments i
  join public.credits c on c.id = i.credit_id
  where c.state = 'active'
    and i.state in ('pending', 'overdue')
    and p_today >= i.due_date - 2
    and p_today < i.due_date
    and (p_user_id is null or i.user_id = p_user_id)
  on conflict do nothing;
  get diagnostics v_rows = row_count;
  v_count := v_count + v_rows;

  -- Installments: due today
  insert into public.notifications (
    user_id, installment_id, notification_type, title, message, details
  )
  select
    i.user_id, i.id, 'DUE_TODAY',
    'Pago para hoy',
    'Tienes una cuota de crédito que vence hoy.',
    jsonb_build_object(
      'credit_id', c.id, 'credit_title', c.title, 'amount', i.total_amount,
      'due_date', i.due_date, 'installment_number', i.installment_number,
      'installment_count', c.installment_count, 'direction', 'OUTFLOW'
    )
  from public.installments i
  join public.credits c on c.id = i.credit_id
  where c.state = 'active'
    and i.state in ('pending', 'overdue')
    and p_today = i.due_date
    and (p_user_id is null or i.user_id = p_user_id)
  on conflict do nothing;
  get diagnostics v_rows = row_count;
  v_count := v_count + v_rows;

  -- Installments: 2 days overdue
  insert into public.notifications (
    user_id, installment_id, notification_type, title, message, details
  )
  select
    i.user_id, i.id, 'OVERDUE_2_DAYS',
    'Pago vencido',
    'Una cuota de crédito sigue pendiente después de su vencimiento.',
    jsonb_build_object(
      'credit_id', c.id, 'credit_title', c.title, 'amount', i.total_amount,
      'due_date', i.due_date, 'installment_number', i.installment_number,
      'installment_count', c.installment_count, 'direction', 'OUTFLOW'
    )
  from public.installments i
  join public.credits c on c.id = i.credit_id
  where c.state = 'active'
    and i.state = 'overdue'
    and p_today between i.due_date + 2 and i.due_date + 6
    and (p_user_id is null or i.user_id = p_user_id)
  on conflict do nothing;
  get diagnostics v_rows = row_count;
  v_count := v_count + v_rows;

  -- Installments: 7 days overdue
  insert into public.notifications (
    user_id, installment_id, notification_type, title, message, details
  )
  select
    i.user_id, i.id, 'OVERDUE_7_DAYS',
    'Pago vencido hace una semana',
    'Una cuota de crédito lleva una semana vencida y sigue pendiente.',
    jsonb_build_object(
      'credit_id', c.id, 'credit_title', c.title, 'amount', i.total_amount,
      'due_date', i.due_date, 'installment_number', i.installment_number,
      'installment_count', c.installment_count, 'direction', 'OUTFLOW'
    )
  from public.installments i
  join public.credits c on c.id = i.credit_id
  where c.state = 'active'
    and i.state = 'overdue'
    and p_today >= i.due_date + 7
    and (p_user_id is null or i.user_id = p_user_id)
  on conflict do nothing;
  get diagnostics v_rows = row_count;
  v_count := v_count + v_rows;

  -- Simple accounts: due soon
  insert into public.notifications (
    user_id, simple_account_id, notification_type, title, message, details
  )
  select
    a.user_id, a.id, 'DUE_SOON',
    case when a.type = 'ACCOUNT_RECEIVABLE' then 'Cobro próximo a vencer' else 'Pago próximo a vencer' end,
    case when a.type = 'ACCOUNT_RECEIVABLE'
      then 'Tienes una cuenta por cobrar que vence pronto.'
      else 'Tienes una cuenta por pagar que vence pronto.' end,
    jsonb_build_object(
      'account_title', a.title, 'amount', a.remaining_balance, 'due_date', a.due_date,
      'direction', case when a.type = 'ACCOUNT_RECEIVABLE' then 'INFLOW' else 'OUTFLOW' end
    )
  from public.simple_accounts a
  where a.state in ('pending', 'overdue', 'rescheduled')
    and a.remaining_balance > 0
    and p_today >= a.due_date - 2
    and p_today < a.due_date
    and (p_user_id is null or a.user_id = p_user_id)
  on conflict do nothing;
  get diagnostics v_rows = row_count;
  v_count := v_count + v_rows;

  -- Simple accounts: due today
  insert into public.notifications (
    user_id, simple_account_id, notification_type, title, message, details
  )
  select
    a.user_id, a.id, 'DUE_TODAY',
    case when a.type = 'ACCOUNT_RECEIVABLE' then 'Cobro para hoy' else 'Pago para hoy' end,
    case when a.type = 'ACCOUNT_RECEIVABLE'
      then 'Tienes una cuenta por cobrar que vence hoy.'
      else 'Tienes una cuenta por pagar que vence hoy.' end,
    jsonb_build_object(
      'account_title', a.title, 'amount', a.remaining_balance, 'due_date', a.due_date,
      'direction', case when a.type = 'ACCOUNT_RECEIVABLE' then 'INFLOW' else 'OUTFLOW' end
    )
  from public.simple_accounts a
  where a.state in ('pending', 'overdue', 'rescheduled')
    and a.remaining_balance > 0
    and p_today = a.due_date
    and (p_user_id is null or a.user_id = p_user_id)
  on conflict do nothing;
  get diagnostics v_rows = row_count;
  v_count := v_count + v_rows;

  -- Simple accounts: 2 days overdue
  insert into public.notifications (
    user_id, simple_account_id, notification_type, title, message, details
  )
  select
    a.user_id, a.id, 'OVERDUE_2_DAYS',
    case when a.type = 'ACCOUNT_RECEIVABLE' then 'Cobro vencido' else 'Pago vencido' end,
    'Una cuenta simple sigue pendiente después de su vencimiento.',
    jsonb_build_object(
      'account_title', a.title, 'amount', a.remaining_balance, 'due_date', a.due_date,
      'direction', case when a.type = 'ACCOUNT_RECEIVABLE' then 'INFLOW' else 'OUTFLOW' end
    )
  from public.simple_accounts a
  where a.state = 'overdue'
    and a.remaining_balance > 0
    and p_today between a.due_date + 2 and a.due_date + 6
    and (p_user_id is null or a.user_id = p_user_id)
  on conflict do nothing;
  get diagnostics v_rows = row_count;
  v_count := v_count + v_rows;

  -- Simple accounts: 7 days overdue
  insert into public.notifications (
    user_id, simple_account_id, notification_type, title, message, details
  )
  select
    a.user_id, a.id, 'OVERDUE_7_DAYS',
    case when a.type = 'ACCOUNT_RECEIVABLE' then 'Cobro vencido hace una semana' else 'Pago vencido hace una semana' end,
    'Una cuenta simple lleva una semana vencida y sigue pendiente.',
    jsonb_build_object(
      'account_title', a.title, 'amount', a.remaining_balance, 'due_date', a.due_date,
      'direction', case when a.type = 'ACCOUNT_RECEIVABLE' then 'INFLOW' else 'OUTFLOW' end
    )
  from public.simple_accounts a
  where a.state = 'overdue'
    and a.remaining_balance > 0
    and p_today >= a.due_date + 7
    and (p_user_id is null or a.user_id = p_user_id)
  on conflict do nothing;
  get diagnostics v_rows = row_count;
  v_count := v_count + v_rows;

  return v_count;
end;
$$;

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
  update public.installments i
  set state = 'overdue'
  from public.credits c
  where i.credit_id = c.id
    and i.user_id = v_user_id
    and i.state = 'pending'
    and i.due_date < v_today
    and c.state = 'active';
  get diagnostics v_installments = row_count;

  update public.simple_accounts
  set state = 'overdue'
  where user_id = v_user_id
    and state in ('pending', 'rescheduled')
    and due_date < v_today
    and remaining_balance > 0;
  get diagnostics v_accounts = row_count;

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
    update public.installments i
    set state = 'overdue'
    from public.credits c
    where i.credit_id = c.id
      and i.state = 'pending'
      and i.due_date < v_today
      and c.state = 'active';
    get diagnostics v_installments = row_count;

    update public.simple_accounts
    set state = 'overdue'
    where state in ('pending', 'rescheduled')
      and due_date < v_today
      and remaining_balance > 0;
    get diagnostics v_accounts = row_count;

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

revoke all on function public.generate_recurring_incomes(date, integer, uuid)
  from public, anon, authenticated;
revoke all on function public.generate_due_notifications(date, uuid)
  from public, anon, authenticated;
revoke all on function public.refresh_my_financial_state()
  from public, anon, authenticated;
revoke all on function public.run_daily_maintenance(date, integer)
  from public, anon, authenticated;

grant execute on function public.refresh_my_financial_state() to authenticated;
grant execute on function public.run_daily_maintenance(date, integer) to service_role;

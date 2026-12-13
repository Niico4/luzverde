-- Align user maintenance with the default recurring income horizon.
-- The 30-day horizon covers the four-week projection and month-end metrics.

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
  select installments_overdue, accounts_overdue
  into v_installments, v_accounts
  from public.mark_financial_overdue(v_today, v_user_id);

  v_incomes := public.generate_recurring_incomes(
    p_today => v_today,
    p_user_id => v_user_id
  );

  v_notifications := public.generate_due_notifications(
    v_today,
    v_user_id
  );

  return jsonb_build_object(
    'installments_overdue', v_installments,
    'accounts_overdue', v_accounts,
    'incomes_generated', v_incomes,
    'notifications_created', v_notifications
  );
end;
$$;
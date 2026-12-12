-- Supabase applies the migration and records its version atomically.
revoke execute on function
  public.add_months(date, integer),
  public.next_occurrence(date, public.recurring_frequency),
  public.next_series_occurrence(date, date, public.recurring_frequency),
  public.handle_new_auth_user(),
  public.handle_auth_user_updated(),
  public.guard_category_update(),
  public.guard_hidden_category(),
  public.validate_payment_target(),
  public.set_updated_at(),
  public.prevent_mutation(),
  public.preserve_initial_due_date(),
  public.set_income_recurrence_anchor()
from public, anon, authenticated, service_role;

-- The invoker pre-request hook still needs authenticated execution.
revoke execute on function public.require_user_id()
from public, anon, service_role;

revoke execute on function public.current_business_date()
from public, anon;

-- Keep service_role execution for financial CHECK constraints.
revoke execute on function public.valid_money(numeric)
from public, anon, authenticated;

revoke execute on function
  public.assert_category(uuid, uuid, public.entity_scope),
  public.build_amortization_plan(numeric, numeric, public.rate_type, integer, date),
  public.find_financial_request(uuid, uuid, text, jsonb),
  public.record_financial_event(uuid, public.financial_event_type, text, uuid, jsonb),
  public.generate_recurring_incomes(date, integer, uuid),
  public.generate_due_notifications(date, uuid)
from service_role;

revoke execute on function
  public.preview_credit_plan(text, text, public.rate_type, integer, date),
  public.create_credit(text, text, text, uuid, numeric, numeric,
    public.rate_type, integer, date, date, integer, date, uuid),
  public.update_credit(uuid, text, text, text, uuid, numeric, numeric,
    public.rate_type, integer, date, date),
  public.delete_credit(uuid),
  public.pay_installment(uuid, uuid),
  public.settle_credit(uuid, uuid, numeric, text, text),
  public.get_credit_settlement_quote(uuid),
  public.create_simple_account(text, text, text, uuid, public.simple_account_type,
    numeric, date, numeric, date, uuid),
  public.update_simple_account(uuid, text, text, text, uuid,
    public.simple_account_type, numeric, date),
  public.delete_simple_account(uuid),
  public.pay_simple_account(uuid, numeric, uuid),
  public.reschedule_simple_account(uuid, date, text, uuid),
  public.create_income(text, text, uuid, numeric, date, boolean,
    public.recurring_frequency, boolean, uuid),
  public.update_income(uuid, text, text, uuid, numeric, date, boolean,
    public.recurring_frequency, boolean),
  public.delete_income(uuid, boolean),
  public.end_income_recurrence(uuid),
  public.receive_income(uuid),
  public.create_category(text, public.entity_scope),
  public.update_category(uuid, text),
  public.delete_category(uuid),
  public.set_category_hidden(uuid, boolean),
  public.update_profile(text, text, text),
  public.update_notification_preferences(boolean),
  public.mark_notification_read(uuid),
  public.mark_all_notifications_read(),
  public.notification_history(integer),
  public.get_finance_snapshot(),
  public.get_income_snapshot(),
  public.refresh_my_financial_state()
from service_role;

notify pgrst, 'reload schema';

begin;

-- The application server uses service-role RPCs and the Auth API. It does
-- not need a parallel table API, including grants inherited from old defaults.
revoke all on table
  public.users, public.notification_preferences, public.categories,
  public.hidden_categories, public.credits, public.installments,
  public.simple_accounts, public.rescheduling_records, public.payments,
  public.incomes, public.notifications, public.financial_events,
  public.automation_runs, public.financial_requests,
  public.credits_decimal, public.installments_decimal,
  public.simple_accounts_decimal, public.incomes_decimal, public.payments_decimal
from service_role;

-- Column grants survive a table-level REVOKE.
revoke update (status) on public.feedback_reports from service_role;
revoke select on public.feedback_reports from service_role;
revoke all on sequence public.financial_events_id_seq from anon, authenticated, service_role;

alter default privileges for role postgres in schema public
  revoke all on tables from anon, authenticated, service_role;
alter default privileges for role postgres in schema public
  revoke all on sequences from anon, authenticated, service_role;

-- Activation is an operational step after the environment is configured.
-- Create the daily job if the historical best-effort migration skipped it.
select cron.schedule(
  'luzverde-daily-maintenance', '0 12 * * *',
  'select public.run_daily_maintenance();'
)
where not exists (
  select 1 from cron.job where jobname = 'luzverde-daily-maintenance'
);

select cron.alter_job(jobid, active := false)
from cron.job
where jobname in (
  'luzverde-daily-maintenance', 'luzverde-email-deliveries',
  'luzverde-feedback-dispatch'
);

notify pgrst, 'reload schema';
commit;

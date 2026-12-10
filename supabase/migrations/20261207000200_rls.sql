-- Row Level Security and least-privilege grants.
-- Authenticated users can only read their own rows; all financial mutations go
-- through SECURITY DEFINER RPCs that validate ownership and business rules.

alter table public.users enable row level security;
alter table public.notification_preferences enable row level security;
alter table public.categories enable row level security;
alter table public.hidden_categories enable row level security;
alter table public.credits enable row level security;
alter table public.installments enable row level security;
alter table public.simple_accounts enable row level security;
alter table public.rescheduling_records enable row level security;
alter table public.payments enable row level security;
alter table public.incomes enable row level security;
alter table public.notifications enable row level security;
alter table public.push_subscriptions enable row level security;
alter table public.financial_events enable row level security;
alter table public.automation_runs enable row level security;

create policy users_select_own on public.users
  for select to authenticated
  using (id = (select auth.uid()));

create policy notification_preferences_select_own on public.notification_preferences
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy categories_select_visible on public.categories
  for select to authenticated
  using (user_id = (select auth.uid()) or (is_system and user_id is null));

create policy hidden_categories_select_own on public.hidden_categories
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy credits_select_own on public.credits
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy installments_select_own on public.installments
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy simple_accounts_select_own on public.simple_accounts
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy rescheduling_records_select_own on public.rescheduling_records
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy payments_select_own on public.payments
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy incomes_select_own on public.incomes
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy notifications_select_own on public.notifications
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy push_subscriptions_select_own on public.push_subscriptions
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy financial_events_select_own on public.financial_events
  for select to authenticated
  using (user_id = (select auth.uid()));

-- No policies for automation_runs: service-role/database only.

revoke all on public.users from anon, authenticated;
revoke all on public.notification_preferences from anon, authenticated;
revoke all on public.categories from anon, authenticated;
revoke all on public.hidden_categories from anon, authenticated;
revoke all on public.credits from anon, authenticated;
revoke all on public.installments from anon, authenticated;
revoke all on public.simple_accounts from anon, authenticated;
revoke all on public.rescheduling_records from anon, authenticated;
revoke all on public.payments from anon, authenticated;
revoke all on public.incomes from anon, authenticated;
revoke all on public.notifications from anon, authenticated;
revoke all on public.push_subscriptions from anon, authenticated;
revoke all on public.financial_events from anon, authenticated;
revoke all on public.automation_runs from anon, authenticated;

grant select on public.users to authenticated;
grant select on public.notification_preferences to authenticated;
grant select on public.categories to authenticated;
grant select on public.hidden_categories to authenticated;
grant select on public.credits to authenticated;
grant select on public.installments to authenticated;
grant select on public.simple_accounts to authenticated;
grant select on public.rescheduling_records to authenticated;
grant select on public.payments to authenticated;
grant select on public.incomes to authenticated;
grant select on public.notifications to authenticated;
grant select on public.push_subscriptions to authenticated;
grant select on public.financial_events to authenticated;

grant all on public.users to service_role;
grant all on public.notification_preferences to service_role;
grant all on public.categories to service_role;
grant all on public.hidden_categories to service_role;
grant all on public.credits to service_role;
grant all on public.installments to service_role;
grant all on public.simple_accounts to service_role;
grant all on public.rescheduling_records to service_role;
grant all on public.payments to service_role;
grant all on public.incomes to service_role;
grant all on public.notifications to service_role;
grant all on public.push_subscriptions to service_role;
grant all on public.financial_events to service_role;
grant all on public.automation_runs to service_role;
grant usage, select on all sequences in schema public to service_role;

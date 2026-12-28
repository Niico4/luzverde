begin;
set local search_path = public, extensions;
select no_plan();

-- N = anon, A = authenticated, S = service_role. The owner is always postgres.
create temp table expected_function_execute (
  signature text primary key,
  api_roles text not null
);

insert into expected_function_execute values
  ('luzverde_private.record_signup_acceptance()', ''),
  ('public.has_current_acceptance()', 'A'),
  ('public.accept_current_documents(text, text, boolean, boolean, boolean)', 'A'),
  ('public.prepare_google_registration(text, text)', 'S'),
  ('luzverde_private.check_api_session()', 'NAS'),
  ('luzverde_private.has_active_session()', 'A'),
  ('public.add_months(date, integer)', ''),
  ('public.assert_category(uuid, uuid, entity_scope)', ''),
  ('public.authorize_email_delivery(uuid, uuid)', 'S'),
  ('public.submit_feedback(uuid, text, text, text)', 'A'),
  ('public.reserve_feedback_reports(integer)', 'S'),
  ('public.finish_feedback_sync(uuid, uuid, uuid, text)', 'S'),
  ('public.pulse_feedback_reports()', ''),
  ('public.advance_due_revision()', ''),
  ('public.advance_income_edit_revision()', ''),
  ('public.advance_credit_edit_revision()', ''),
  ('public.advance_simple_account_edit_revision()', ''),
  ('public.pulse_email_deliveries()', ''),
  ('public.reminder_event(integer)', ''),
  ('public.build_amortization_plan(numeric, numeric, rate_type, integer, date)', ''),
  ('public.build_credit_schedule(credit_mode, numeric, numeric, numeric, rate_type, integer, date)', ''),
  ('public.claim_notification_deliveries(integer, text, uuid)', 'S'),
  ('public.create_category(text, entity_scope)', 'A'),
  ('public.create_credit(text, text, text, uuid, numeric, numeric, rate_type, integer, date, date, integer, date, uuid, credit_mode, numeric)', 'A'),
  ('public.create_income(text, text, uuid, numeric, date, boolean, recurring_frequency, boolean, uuid)', 'A'),
  ('public.create_simple_account(text, text, text, uuid, simple_account_type, numeric, date, numeric, date, uuid)', 'A'),
  ('public.current_business_date()', 'AS'),
  ('public.delete_category(uuid)', 'A'),
  ('public.delete_credit(uuid, text)', 'A'),
  ('public.delete_income(uuid, text, boolean)', 'A'),
  ('public.delete_simple_account(uuid, text)', 'A'),
  ('public.end_income_recurrence(uuid)', 'A'),
  ('public.enqueue_notification(notifications)', ''),
  ('public.enqueue_welcome_email()', ''),
  ('public.find_financial_request(uuid, uuid, text, jsonb)', ''),
  ('public.finish_notification_delivery(uuid, uuid, boolean, boolean, text, boolean)', 'S'),
  ('public.generate_due_notifications(date, uuid)', ''),
  ('public.generate_recurring_incomes(date, integer, uuid)', ''),
  ('public.get_agenda_week_snapshot(date)', 'A'),
  ('public.get_credit_detail_snapshot(uuid)', 'A'),
  ('public.get_credit_settlement_quote(uuid)', 'A'),
  ('public.get_finance_snapshot()', 'A'),
  ('public.get_finance_overview_snapshot()', 'A'),
  ('public.get_income_snapshot()', 'A'),
  ('public.get_income_list_snapshot(text, text, integer, integer)', 'A'),
  ('public.get_obligations_snapshot()', 'A'),
  ('public.get_obligations_list_snapshot(text, text, text, text, text, integer, integer)', 'A'),
  ('public.get_simple_account_detail_snapshot(uuid, integer, integer, uuid)', 'A'),
  ('public.guard_category_update()', ''),
  ('public.guard_hidden_category()', ''),
  ('public.handle_auth_user_updated()', ''),
  ('public.handle_new_auth_user()', ''),
  ('public.mark_all_notifications_read()', 'A'),
  ('public.mark_financial_overdue(date, uuid)', ''),
  ('public.mark_notification_read(uuid)', 'A'),
  ('public.next_occurrence(date, recurring_frequency)', ''),
  ('public.next_series_occurrence(date, date, recurring_frequency)', ''),
  ('public.notification_history(integer)', 'A'),
  ('public.on_notification_enqueue()', ''),
  ('public.pay_installment(uuid, uuid)', 'A'),
  ('public.pay_simple_account(uuid, numeric, uuid)', 'A'),
  ('public.preserve_initial_due_date()', ''),
  ('public.prevent_mutation()', ''),
  ('public.preview_credit_plan(text, text, rate_type, integer, date, credit_mode, text)', 'A'),
  ('public.receive_income(uuid, text, uuid)', 'A'),
  ('public.record_financial_event(uuid, financial_event_type, text, uuid, jsonb)', ''),
  ('public.refresh_my_financial_state()', 'A'),
  ('public.require_user_id()', 'A'),
  ('public.reschedule_simple_account(uuid, date, text, text, uuid)', 'A'),
  ('public.run_daily_maintenance(date, integer)', 'S'),
  ('public.set_category_hidden(uuid, boolean)', 'A'),
  ('public.set_income_recurrence_anchor()', ''),
  ('public.set_updated_at()', ''),
  ('public.settle_credit(uuid, uuid, numeric, text, text)', 'A'),
  ('public.update_category(uuid, text)', 'A'),
  ('public.update_credit(uuid, text, text, text, uuid, numeric, numeric, rate_type, integer, date, date, credit_mode, numeric, text)', 'A'),
  ('public.update_income(uuid, text, text, uuid, numeric, date, boolean, recurring_frequency, text, boolean)', 'A'),
  ('public.update_notification_preferences(boolean)', 'A'),
  ('public.update_profile(text, text, text)', 'A'),
  ('public.update_simple_account(uuid, text, text, text, uuid, simple_account_type, numeric, date, text)', 'A'),
  ('public.valid_money(numeric)', 'S'),
  ('public.validate_credit_mode(credit_mode, numeric, numeric, numeric, rate_type, integer)', ''),
  ('public.validate_credit_schedule_dates(date, integer)', ''),
  ('public.validate_payment_target()', '');

-- Platform functions use separate schemas; exclude extension members even
-- when installed in public. Do not filter by owner: that would hide drift.
create temp view own_functions as
select p.oid, p.proowner, p.proacl,
  format('%I.%I(%s)', n.nspname, p.proname, oidvectortypes(p.proargtypes)) as signature
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname in ('public', 'luzverde_private')
  and p.prokind in ('f', 'w')
  and not exists (
    select from pg_depend d
    where d.classid = 'pg_proc'::regclass and d.objid = p.oid
      and d.refclassid = 'pg_extension'::regclass and d.deptype = 'e'
  );

select set_eq(
  'select signature from own_functions',
  'select signature from expected_function_execute',
  'every application function has an exact classified signature'
);

create temp view expected_execute_roles as
select e.signature, r.role_name, r.code = '' or strpos(e.api_roles, r.code) > 0 as can_execute
from expected_function_execute e
cross join (values ('postgres', ''), ('anon', 'N'), ('authenticated', 'A'),
  ('service_role', 'S')) as r(role_name, code);

select is(f.proowner, 'postgres'::regrole::oid, e.signature || ': owner')
from expected_function_execute e
left join own_functions f using (signature)
order by e.signature;

-- Expand NULL ACLs to PostgreSQL defaults. Compare direct grants, grantors,
-- and grant options; PUBLIC and any unlisted grantee fail this comparison.
select bag_eq(
  format($$
    select case when a.grantee = 0 then 'PUBLIC' else pg_get_userbyid(a.grantee)::text end as grantee,
      pg_get_userbyid(a.grantor)::text as grantor, a.privilege_type, a.is_grantable
    from own_functions f
    cross join lateral aclexplode(coalesce(f.proacl, acldefault('f', f.proowner))) a
    where f.signature = %L
  $$, e.signature),
  format($$
    select role_name as grantee, 'postgres'::text as grantor,
      'EXECUTE'::text as privilege_type, false as is_grantable
    from expected_execute_roles where signature = %L and can_execute
  $$, e.signature),
  e.signature || ': exact ACL'
)
from expected_function_execute e
order by e.signature;

select is(has_function_privilege(e.role_name, f.oid, 'EXECUTE'), e.can_execute,
  e.signature || ': effective EXECUTE for ' || e.role_name)
from expected_execute_roles e
left join own_functions f using (signature)
order by e.signature, e.role_name;

select ok(not has_table_privilege(role_name, 'auth.sessions', 'SELECT'),
  role_name || ' cannot read auth.sessions')
from (values ('anon'), ('authenticated'), ('service_role')) roles(role_name);

select * from finish();
rollback;

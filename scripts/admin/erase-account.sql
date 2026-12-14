-- Operator-only, in a drained maintenance window. See docs/LEGAL_OPERATIONS.md.
\set ON_ERROR_STOP on
begin;
set local lock_timeout = '5s';
set local statement_timeout = '60s';
select set_config('luzverde.erase_id', :'user_id'::uuid::text, true),
       set_config('luzverde.erase_email', lower(trim(:'verified_email')), true) is not null;
do $$ declare target uuid := current_setting('luzverde.erase_id')::uuid; begin
  perform 1 from auth.users where id=target and lower(email)=current_setting('luzverde.erase_email') for update;
  if not found then raise exception 'Identity mismatch or account already absent'; end if;
  if exists (select from cron.job where active and jobname in ('luzverde-daily-maintenance','luzverde-email-deliveries','luzverde-feedback-dispatch')) then raise exception 'Drain jobs first'; end if;
end $$;
-- Transactional locks exclude other writers until the original triggers are restored.
lock table public.payments, public.financial_events in access exclusive mode;
alter table public.payments disable trigger payments_immutable;
alter table public.financial_events disable trigger financial_events_immutable;
delete from public.financial_events where user_id=:'user_id';
delete from public.payments where user_id=:'user_id';
alter table public.payments enable trigger payments_immutable;
alter table public.financial_events enable trigger financial_events_immutable;
delete from public.notification_deliveries where user_id=:'user_id';
delete from public.notifications where user_id=:'user_id';
delete from public.incomes where user_id=:'user_id';
delete from public.credits where user_id=:'user_id';
delete from public.simple_accounts where user_id=:'user_id';
delete from auth.refresh_tokens where user_id=:'user_id';
delete from auth.sessions where user_id=:'user_id';
delete from luzverde_private.google_registrations where subject in (select provider_id from auth.identities where user_id=:'user_id' and provider='google');
delete from auth.users where id=:'user_id';
commit;

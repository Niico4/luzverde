-- ============================================================
-- Active user session enforcement
-- ============================================================

create schema if not exists luzverde_private;

revoke all on schema luzverde_private
from public, anon, authenticated, service_role;

grant usage on schema luzverde_private
to anon, authenticated, service_role;


-- ============================================================
-- Session validation
-- ============================================================

create or replace function luzverde_private.has_active_session()
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_user_id uuid;
  v_session_id text := auth.jwt() ->> 'session_id';
begin
  begin
    v_user_id := auth.uid();
  exception
    when invalid_text_representation then
      return false;
  end;

  if v_user_id is null
    or v_session_id is null
    or not pg_catalog.pg_input_is_valid(v_session_id, 'uuid')
  then
    return false;
  end if;

  return exists (
    select 1
    from auth.sessions as session
    where session.id = v_session_id::uuid
      and session.user_id = v_user_id
      and (
        session.not_after is null
        or session.not_after > pg_catalog.statement_timestamp()
      )
  );
end;
$$;

revoke all on function luzverde_private.has_active_session()
from public, anon, authenticated, service_role;

grant execute on function luzverde_private.has_active_session()
to authenticated;


-- ============================================================
-- User RPC authorization
-- ============================================================

create or replace function public.require_user_id()
returns uuid
language plpgsql
stable
security invoker
set search_path = ''
as $$
begin
  if not luzverde_private.has_active_session() then
    raise sqlstate 'PT401'
      using message = 'SESSION_INVALID';
  end if;

  return auth.uid();
end;
$$;


-- ============================================================
-- Restrictive RLS policies
-- ============================================================

do $$
declare
  v_table text;
begin
  foreach v_table in array array[
    'users',
    'credits',
    'installments',
    'simple_accounts',
    'payments',
    'incomes',
    'categories',
    'hidden_categories',
    'rescheduling_records',
    'financial_events',
    'notifications',
    'notification_preferences'
  ]
  loop
    execute format(
      'create policy active_session_required
       on public.%I
       as restrictive
       for select
       to authenticated
       using (
         (select luzverde_private.has_active_session())
       )',
      v_table
    );
  end loop;
end;
$$;


-- ============================================================
-- PostgREST request authorization
-- ============================================================

create or replace function luzverde_private.check_api_session()
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if current_user = 'authenticated' then
    perform public.require_user_id();
  end if;
end;
$$;

revoke all on function luzverde_private.check_api_session()
from public, anon, authenticated, service_role;

grant execute on function luzverde_private.check_api_session()
to anon, authenticated, service_role;


-- ============================================================
-- Register PostgREST hook
-- ============================================================

alter role authenticator
set pgrst.db_pre_request =
  'luzverde_private.check_api_session';

notify pgrst, 'reload config';
notify pgrst, 'reload schema';
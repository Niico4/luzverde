-- Reconcile already-installed SEC-01A bodies without changing ACLs.
begin;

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

commit;

begin;

-- Append-only to the application. No evidence is inferred for old accounts.
create table luzverde_private.legal_acceptances (
  user_id uuid not null references auth.users(id) on delete cascade,
  terms_version text not null,
  privacy_version text not null,
  declared_adult boolean not null check (declared_adult),
  accepted_at timestamptz not null default statement_timestamp(),
  source text not null check (source in ('email','google','session')),
  primary key (user_id, terms_version, privacy_version)
);
alter table luzverde_private.legal_acceptances enable row level security;
revoke all on luzverde_private.legal_acceptances from public, anon, authenticated, service_role;

-- Only the registration callback can admit a verified Google subject. Native
-- Google login cannot create an account merely by following an authorize URL.
create table luzverde_private.google_registrations (
  subject text primary key,
  expires_at timestamptz not null
);
alter table luzverde_private.google_registrations enable row level security;
revoke all on luzverde_private.google_registrations from public, anon, authenticated, service_role;
create function public.prepare_google_registration(p_subject text, p_version text) returns void
language plpgsql security definer set search_path='' as $$
begin
  if p_version is distinct from '1' or p_subject is null or length(p_subject) not between 1 and 255 then
    raise exception 'INVALID_REGISTRATION';
  end if;
  delete from luzverde_private.google_registrations where expires_at <= now();
  insert into luzverde_private.google_registrations values (p_subject, now()+interval '1 minute')
  on conflict (subject) do update set expires_at=excluded.expires_at;
end $$;
revoke all on function public.prepare_google_registration(text,text) from public, anon, authenticated, service_role;
grant execute on function public.prepare_google_registration(text,text) to service_role;

create function luzverde_private.record_signup_acceptance() returns trigger
language plpgsql security definer set search_path='' as $$
declare provider text := coalesce(new.raw_app_meta_data->>'provider','email');
begin
  if provider = 'google' then
    delete from luzverde_private.google_registrations where subject=new.raw_user_meta_data->>'sub' and expires_at>now();
    if not found then raise exception 'GOOGLE_REGISTRATION_REQUIRED'; end if;
  elsif provider <> 'email' or (new.raw_user_meta_data->'legal') is distinct from
    '{"terms":"1","privacy":"1","adult":true,"authorized":true,"accepted":true}'::jsonb then
    raise exception 'LEGAL_ACCEPTANCE_REQUIRED';
  end if;
  insert into luzverde_private.legal_acceptances(user_id,terms_version,privacy_version,declared_adult,source)
  values(new.id,'1','1',true,provider);
  return new;
end $$;
revoke all on function luzverde_private.record_signup_acceptance() from public, anon, authenticated, service_role;
create trigger aa_record_signup_acceptance after insert on auth.users for each row execute function luzverde_private.record_signup_acceptance();

create function public.has_current_acceptance() returns boolean language sql stable security definer set search_path='' as $$
  select luzverde_private.has_active_session() and exists(select from luzverde_private.legal_acceptances
    where user_id=auth.uid() and terms_version='1' and privacy_version='1');
$$;
create function public.accept_current_documents(p_terms text,p_privacy text,p_adult boolean,p_authorized boolean,p_accepted boolean) returns void
language plpgsql security definer set search_path='' as $$
begin
  if not luzverde_private.has_active_session() then raise sqlstate 'PT401' using message='SESSION_INVALID'; end if;
  if p_terms is distinct from '1' or p_privacy is distinct from '1' or p_adult is not true or p_authorized is not true or p_accepted is not true then
    raise exception 'LEGAL_ACCEPTANCE_REQUIRED';
  end if;
  insert into luzverde_private.legal_acceptances(user_id,terms_version,privacy_version,declared_adult,source)
  values(auth.uid(),p_terms,p_privacy,true,'session') on conflict do nothing;
end $$;
revoke all on function public.has_current_acceptance(), public.accept_current_documents(text,text,boolean,boolean,boolean) from public, anon, authenticated, service_role;
grant execute on function public.has_current_acceptance(), public.accept_current_documents(text,text,boolean,boolean,boolean) to authenticated;

create or replace function public.require_user_id() returns uuid language plpgsql stable security invoker set search_path='' as $$
begin
  if not luzverde_private.has_active_session() then raise sqlstate 'PT401' using message='SESSION_INVALID'; end if;
  if not public.has_current_acceptance() then raise sqlstate 'PT403' using message='LEGAL_ACCEPTANCE_REQUIRED'; end if;
  return auth.uid();
end $$;
create or replace function luzverde_private.check_api_session() returns void language plpgsql security invoker set search_path='' as $$
begin
  if current_user='authenticated' then
    if current_setting('request.path',true) in ('/rpc/accept_current_documents','/rpc/has_current_acceptance') then
      if not luzverde_private.has_active_session() then raise sqlstate 'PT401' using message='SESSION_INVALID'; end if;
    else
      perform public.require_user_id();
    end if;
  end if;
end $$;
do $$ declare t text; begin
  foreach t in array array['users','credits','installments','simple_accounts','payments','incomes','categories','hidden_categories','rescheduling_records','financial_events','notifications','notification_preferences'] loop
    execute format('create policy current_acceptance_required on public.%I as restrictive for select to authenticated using ((select public.has_current_acceptance()))',t);
  end loop;
end $$;
notify pgrst,'reload schema';
commit;

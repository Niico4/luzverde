-- Populate profile information for new users.
create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  v_first text;
  v_last text;
  v_full text;
begin
  v_full := coalesce(
    new.raw_user_meta_data ->> 'full_name',
    new.raw_user_meta_data ->> 'name',
    ''
  );

  v_first := coalesce(
    nullif(new.raw_user_meta_data ->> 'first_name', ''),
    nullif(split_part(v_full, ' ', 1), ''),
    ''
  );

  v_last := coalesce(
    nullif(new.raw_user_meta_data ->> 'last_name', ''),
    nullif(btrim(substr(v_full, char_length(v_first) + 1)), ''),
    ''
  );

  insert into public.users (
    id,
    email,
    first_name,
    last_name,
    avatar_url
  )
  values (
    new.id,
    coalesce(new.email, ''),
    v_first,
    v_last,
    coalesce(
      nullif(new.raw_user_meta_data ->> 'avatar_url', ''),
      nullif(new.raw_user_meta_data ->> 'picture', '')
    )
  )
  on conflict (id) do nothing;

  insert into public.notification_preferences (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$function$;


-- Synchronize email and newly available avatars.
create or replace function public.handle_auth_user_updated()
returns trigger
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
begin
  update public.users as u
  set
    email = coalesce(new.email, u.email),
    avatar_url = case
      when u.avatar_url is null
        and coalesce(
          nullif(old.raw_user_meta_data ->> 'avatar_url', ''),
          nullif(old.raw_user_meta_data ->> 'picture', '')
        ) is null
      then coalesce(
        nullif(new.raw_user_meta_data ->> 'avatar_url', ''),
        nullif(new.raw_user_meta_data ->> 'picture', '')
      )
      else u.avatar_url
    end
  where u.id = new.id;

  return new;
end;
$function$;


-- Backfill missing avatars for existing Google users.
update public.users as u
set avatar_url = coalesce(
  nullif(a.raw_user_meta_data ->> 'avatar_url', ''),
  nullif(a.raw_user_meta_data ->> 'picture', '')
)
from auth.users as a
where u.id = a.id
  and u.avatar_url is null
  and exists (
    select 1
    from auth.identities as i
    where i.user_id = a.id
      and i.provider = 'google'
  )
  and coalesce(
    nullif(a.raw_user_meta_data ->> 'avatar_url', ''),
    nullif(a.raw_user_meta_data ->> 'picture', '')
  ) is not null;
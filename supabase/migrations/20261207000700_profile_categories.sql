-- Profile, categories, notification preferences, push subscriptions and reads.

create or replace function public.update_profile(
  p_first_name text,
  p_last_name text,
  p_avatar_url text
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := public.require_user_id();
begin
  update public.users
  set first_name = btrim(coalesce(p_first_name, '')),
      last_name = btrim(coalesce(p_last_name, '')),
      avatar_url = nullif(btrim(p_avatar_url), '')
  where id = v_user_id;
end;
$$;

create or replace function public.update_notification_preferences(
  p_push_enabled boolean,
  p_email_enabled boolean
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := public.require_user_id();
begin
  insert into public.notification_preferences (user_id, push_enabled, email_enabled)
  values (v_user_id, coalesce(p_push_enabled, false), coalesce(p_email_enabled, true))
  on conflict (user_id) do update
  set push_enabled = excluded.push_enabled,
      email_enabled = excluded.email_enabled,
      updated_at = now();
end;
$$;

create or replace function public.create_category(
  p_name text,
  p_entity_scope public.entity_scope
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := public.require_user_id();
  v_id uuid;
begin
  if p_name is null or char_length(btrim(p_name)) = 0 then
    raise exception 'CATEGORY_NAME_REQUIRED';
  end if;
  if p_entity_scope is null then
    raise exception 'CATEGORY_SCOPE_REQUIRED';
  end if;
  if exists (
    select 1
    from public.categories c
    where c.entity_scope = p_entity_scope
      and lower(btrim(c.name)) = lower(btrim(p_name))
      and (c.user_id = v_user_id or c.is_system)
  ) then
    raise exception 'CATEGORY_DUPLICATE';
  end if;

  insert into public.categories (user_id, name, entity_scope, is_system)
  values (v_user_id, btrim(p_name), p_entity_scope, false)
  returning id into v_id;

  return v_id;
end;
$$;

create or replace function public.update_category(
  p_category_id uuid,
  p_name text
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := public.require_user_id();
  v_category public.categories%rowtype;
begin
  select * into v_category
  from public.categories
  where id = p_category_id and user_id = v_user_id
  for update;

  if not found then
    raise exception 'CATEGORY_NOT_FOUND';
  end if;
  if v_category.is_system then
    raise exception 'SYSTEM_CATEGORY_NOT_EDITABLE';
  end if;
  if p_name is null or char_length(btrim(p_name)) = 0 then
    raise exception 'CATEGORY_NAME_REQUIRED';
  end if;
  if exists (
    select 1
    from public.categories c
    where c.id <> p_category_id
      and c.entity_scope = v_category.entity_scope
      and lower(btrim(c.name)) = lower(btrim(p_name))
      and (c.user_id = v_user_id or c.is_system)
  ) then
    raise exception 'CATEGORY_DUPLICATE';
  end if;

  update public.categories set name = btrim(p_name) where id = p_category_id;
  return p_category_id;
end;
$$;

create or replace function public.delete_category(p_category_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := public.require_user_id();
  v_category public.categories%rowtype;
begin
  select * into v_category
  from public.categories
  where id = p_category_id and user_id = v_user_id
  for update;

  if not found then
    raise exception 'CATEGORY_NOT_FOUND';
  end if;
  if v_category.is_system then
    raise exception 'SYSTEM_CATEGORY_NOT_DELETABLE';
  end if;
  if exists (select 1 from public.credits where category_id = p_category_id)
     or exists (select 1 from public.simple_accounts where category_id = p_category_id)
     or exists (select 1 from public.incomes where category_id = p_category_id) then
    raise exception 'CATEGORY_IN_USE';
  end if;

  delete from public.categories where id = p_category_id;
end;
$$;

create or replace function public.set_category_hidden(
  p_category_id uuid,
  p_hidden boolean
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := public.require_user_id();
  v_is_system boolean;
begin
  select is_system into v_is_system
  from public.categories
  where id = p_category_id;

  if v_is_system is null or not v_is_system then
    raise exception 'ONLY_SYSTEM_CATEGORIES_CAN_BE_HIDDEN';
  end if;

  if p_hidden then
    insert into public.hidden_categories (user_id, category_id)
    values (v_user_id, p_category_id)
    on conflict do nothing;
  else
    delete from public.hidden_categories
    where user_id = v_user_id and category_id = p_category_id;
  end if;
end;
$$;

create or replace function public.mark_notification_read(p_notification_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := public.require_user_id();
begin
  update public.notifications
  set is_read = true,
      read_at = coalesce(read_at, now())
  where id = p_notification_id and user_id = v_user_id;
end;
$$;

create or replace function public.mark_all_notifications_read()
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := public.require_user_id();
  v_count integer;
begin
  update public.notifications
  set is_read = true,
      read_at = now()
  where user_id = v_user_id and not is_read;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

create or replace function public.register_push_subscription(
  p_endpoint text,
  p_p256dh text,
  p_auth text,
  p_user_agent text default null
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := public.require_user_id();
  v_id uuid;
begin
  if p_endpoint is null or p_p256dh is null or p_auth is null then
    raise exception 'INVALID_PUSH_SUBSCRIPTION';
  end if;

  insert into public.push_subscriptions (user_id, endpoint, p256dh, auth, user_agent)
  values (v_user_id, p_endpoint, p_p256dh, p_auth, p_user_agent)
  on conflict (endpoint) do update
  set user_id = excluded.user_id,
      p256dh = excluded.p256dh,
      auth = excluded.auth,
      user_agent = excluded.user_agent
  returning id into v_id;

  return v_id;
end;
$$;

create or replace function public.remove_push_subscription(p_endpoint text)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := public.require_user_id();
begin
  delete from public.push_subscriptions
  where endpoint = p_endpoint and user_id = v_user_id;
end;
$$;

revoke all on function public.update_profile(text, text, text) from public, anon, authenticated;
revoke all on function public.update_notification_preferences(boolean, boolean) from public, anon, authenticated;
revoke all on function public.create_category(text, public.entity_scope) from public, anon, authenticated;
revoke all on function public.update_category(uuid, text) from public, anon, authenticated;
revoke all on function public.delete_category(uuid) from public, anon, authenticated;
revoke all on function public.set_category_hidden(uuid, boolean) from public, anon, authenticated;
revoke all on function public.mark_notification_read(uuid) from public, anon, authenticated;
revoke all on function public.mark_all_notifications_read() from public, anon, authenticated;
revoke all on function public.register_push_subscription(text, text, text, text) from public, anon, authenticated;
revoke all on function public.remove_push_subscription(text) from public, anon, authenticated;

grant execute on function public.update_profile(text, text, text) to authenticated;
grant execute on function public.update_notification_preferences(boolean, boolean) to authenticated;
grant execute on function public.create_category(text, public.entity_scope) to authenticated;
grant execute on function public.update_category(uuid, text) to authenticated;
grant execute on function public.delete_category(uuid) to authenticated;
grant execute on function public.set_category_hidden(uuid, boolean) to authenticated;
grant execute on function public.mark_notification_read(uuid) to authenticated;
grant execute on function public.mark_all_notifications_read() to authenticated;
grant execute on function public.register_push_subscription(text, text, text, text) to authenticated;
grant execute on function public.remove_push_subscription(text) to authenticated;

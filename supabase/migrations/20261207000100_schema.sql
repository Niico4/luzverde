-- LuzVerde core schema.
-- Money is stored as NUMERIC(14,2). Business dates are resolved in America/Bogota.
-- Auth is delegated to Supabase Auth; public.users is a profile owned by auth.users.

create extension if not exists pgcrypto;

create type public.entity_scope as enum ('CREDIT', 'SIMPLE_ACCOUNT', 'INCOME');
create type public.credit_state as enum ('active', 'completed', 'liquidated');
create type public.installment_state as enum ('pending', 'paid', 'paid_late', 'overdue', 'cancelled');
create type public.simple_account_type as enum ('ACCOUNT_PAYABLE', 'ACCOUNT_RECEIVABLE');
create type public.simple_account_state as enum ('pending', 'overdue', 'rescheduled', 'paid');
create type public.income_state as enum ('pending', 'received');
create type public.recurring_frequency as enum ('WEEKLY', 'SEMIMONTHLY', 'MONTHLY');
create type public.rate_type as enum ('EA', 'PERIODIC');
create type public.amortization_type as enum ('FIXED');
create type public.notification_type as enum (
  'DUE_SOON',
  'DUE_TODAY',
  'OVERDUE_2_DAYS',
  'OVERDUE_7_DAYS',
  'PAYMENT_CONFIRMATION',
  'SYSTEM'
);
create type public.financial_event_type as enum (
  'CREDIT_CREATED',
  'CREDIT_UPDATED',
  'CREDIT_DELETED',
  'CREDIT_COMPLETED',
  'CREDIT_SETTLED',
  'INSTALLMENT_PAID',
  'SIMPLE_ACCOUNT_CREATED',
  'SIMPLE_ACCOUNT_UPDATED',
  'SIMPLE_ACCOUNT_DELETED',
  'SIMPLE_ACCOUNT_PAYMENT',
  'SIMPLE_ACCOUNT_RESCHEDULED',
  'INCOME_CREATED',
  'INCOME_UPDATED',
  'INCOME_DELETED',
  'INCOME_RECEIVED',
  'INCOME_GENERATED',
  'STATUS_OVERDUE',
  'NOTIFICATION_CREATED'
);

-- ---------------------------------------------------------------------------
-- Profile
-- ---------------------------------------------------------------------------

create table public.users (
  id uuid primary key references auth.users (id) on delete cascade,
  first_name text not null default '',
  last_name text not null default '',
  email text not null default '',
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint users_first_name_len check (char_length(first_name) <= 100),
  constraint users_last_name_len check (char_length(last_name) <= 100)
);

create table public.notification_preferences (
  user_id uuid primary key references public.users (id) on delete cascade,
  push_enabled boolean not null default false,
  email_enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Categories
-- ---------------------------------------------------------------------------

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.users (id) on delete cascade,
  name text not null,
  entity_scope public.entity_scope not null,
  is_system boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint categories_name_len check (char_length(btrim(name)) between 1 and 60),
  constraint categories_owner_matches_system check (
    (is_system and user_id is null) or (not is_system and user_id is not null)
  )
);

create unique index categories_system_name_unique
  on public.categories (entity_scope, lower(btrim(name)))
  where is_system;

create unique index categories_user_name_unique
  on public.categories (user_id, entity_scope, lower(btrim(name)))
  where not is_system;

create table public.hidden_categories (
  user_id uuid not null references public.users (id) on delete cascade,
  category_id uuid not null references public.categories (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, category_id)
);

-- ---------------------------------------------------------------------------
-- Credits and installments
-- ---------------------------------------------------------------------------

create table public.credits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  category_id uuid references public.categories (id) on delete restrict,
  request_id uuid not null default gen_random_uuid(),
  title text not null,
  description text,
  creditor_name text,
  principal_amount numeric(14, 2) not null,
  interest_rate numeric(9, 6) not null default 0,
  rate_type public.rate_type not null default 'EA',
  installment_count integer not null,
  start_date date not null,
  first_due_date date not null,
  amortization_type public.amortization_type not null default 'FIXED',
  state public.credit_state not null default 'active',
  settled_at timestamptz,
  settlement_total numeric(14, 2),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint credits_title_len check (char_length(btrim(title)) between 1 and 120),
  constraint credits_principal_positive check (principal_amount > 0),
  constraint credits_rate_non_negative check (interest_rate >= 0 and interest_rate < 1000),
  constraint credits_installments_range check (installment_count between 1 and 360),
  constraint credits_first_due_after_start check (first_due_date > start_date),
  constraint credits_settlement_consistent check (
    (state = 'liquidated' and settled_at is not null and settlement_total is not null)
    or (state <> 'liquidated' and settled_at is null and settlement_total is null)
  )
);

create unique index credits_user_request_unique on public.credits (user_id, request_id);

create table public.installments (
  id uuid primary key default gen_random_uuid(),
  credit_id uuid not null references public.credits (id) on delete cascade,
  user_id uuid not null references public.users (id) on delete cascade,
  installment_number integer not null,
  due_date date not null,
  principal_amount numeric(14, 2) not null,
  interest_amount numeric(14, 2) not null,
  total_amount numeric(14, 2) not null,
  remaining_balance numeric(14, 2) not null,
  state public.installment_state not null default 'pending',
  paid_at timestamptz,
  paid_business_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint installments_number_positive check (installment_number > 0),
  constraint installments_principal_non_negative check (principal_amount >= 0),
  constraint installments_interest_non_negative check (interest_amount >= 0),
  constraint installments_total_matches check (total_amount = principal_amount + interest_amount),
  constraint installments_balance_non_negative check (remaining_balance >= 0),
  constraint installments_paid_consistency check (
    (state in ('paid', 'paid_late') and paid_at is not null and paid_business_date is not null)
    or (state not in ('paid', 'paid_late'))
  ),
  unique (credit_id, installment_number)
);

create index installments_user_due_idx on public.installments (user_id, due_date);
create index installments_user_state_idx on public.installments (user_id, state);
create index installments_credit_idx on public.installments (credit_id, installment_number);

-- ---------------------------------------------------------------------------
-- Simple accounts and rescheduling history
-- ---------------------------------------------------------------------------

create table public.simple_accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  category_id uuid references public.categories (id) on delete restrict,
  request_id uuid not null default gen_random_uuid(),
  title text not null,
  description text,
  counterparty_name text,
  type public.simple_account_type not null,
  initial_amount numeric(14, 2) not null,
  remaining_balance numeric(14, 2) not null,
  initial_due_date date not null,
  due_date date not null,
  state public.simple_account_state not null default 'pending',
  paid_at timestamptz,
  paid_business_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint simple_accounts_title_len check (char_length(btrim(title)) between 1 and 120),
  constraint simple_accounts_amount_positive check (initial_amount > 0),
  constraint simple_accounts_balance_range check (
    remaining_balance >= 0 and remaining_balance <= initial_amount
  ),
  constraint simple_accounts_paid_consistency check (
    (state = 'paid' and remaining_balance = 0 and paid_at is not null and paid_business_date is not null)
    or (state <> 'paid' and remaining_balance > 0)
  ),
  constraint simple_accounts_due_date_valid check (due_date >= initial_due_date)
);

create unique index simple_accounts_user_request_unique on public.simple_accounts (user_id, request_id);
create index simple_accounts_user_due_idx on public.simple_accounts (user_id, due_date);
create index simple_accounts_user_state_idx on public.simple_accounts (user_id, state);

create table public.rescheduling_records (
  id uuid primary key default gen_random_uuid(),
  simple_account_id uuid not null references public.simple_accounts (id) on delete cascade,
  user_id uuid not null references public.users (id) on delete cascade,
  request_id uuid not null default gen_random_uuid(),
  reason text,
  previous_state public.simple_account_state not null,
  previous_due_date date not null,
  new_due_date date not null,
  rescheduled_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint rescheduling_reason_len check (reason is null or char_length(reason) <= 300),
  unique (simple_account_id, request_id)
);

-- ---------------------------------------------------------------------------
-- Payments (immutable historical records)
-- ---------------------------------------------------------------------------

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  installment_id uuid references public.installments (id) on delete restrict,
  simple_account_id uuid references public.simple_accounts (id) on delete restrict,
  credit_id uuid references public.credits (id) on delete restrict,
  idempotency_key uuid not null,
  amount numeric(14, 2) not null,
  paid_at timestamptz not null default now(),
  business_date date not null default ((now() at time zone 'America/Bogota')::date),
  recorded_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint payments_amount_positive check (amount > 0),
  constraint payments_single_target check (
    num_nonnulls(installment_id, simple_account_id, credit_id) = 1
  )
);

comment on table public.payments is
  'Immutable financial movements. business_date is the movement date; recorded_at is the registration instant.';

create unique index payments_user_idempotency_unique on public.payments (user_id, idempotency_key);
create unique index payments_installment_unique on public.payments (installment_id)
  where installment_id is not null;
create unique index payments_credit_settlement_unique on public.payments (credit_id)
  where credit_id is not null;
create index payments_user_business_date_idx on public.payments (user_id, business_date);
create index payments_simple_account_idx on public.payments (simple_account_id)
  where simple_account_id is not null;

-- ---------------------------------------------------------------------------
-- Incomes
-- ---------------------------------------------------------------------------

create table public.incomes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  category_id uuid references public.categories (id) on delete restrict,
  request_id uuid not null default gen_random_uuid(),
  title text not null,
  description text,
  amount numeric(14, 2) not null,
  is_recurring boolean not null default false,
  recurring_frequency public.recurring_frequency,
  parent_recurring_id uuid references public.incomes (id) on delete set null,
  scheduled_date date not null,
  last_generated_at timestamptz,
  generated_through date,
  state public.income_state not null default 'pending',
  received_at timestamptz,
  received_business_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint incomes_title_len check (char_length(btrim(title)) between 1 and 120),
  constraint incomes_amount_positive check (amount > 0),
  constraint incomes_frequency_required check (not is_recurring or recurring_frequency is not null),
  constraint incomes_parent_not_self check (parent_recurring_id is null or parent_recurring_id <> id),
  constraint incomes_received_consistency check (
    (state = 'received' and received_at is not null and received_business_date is not null)
    or (state = 'pending' and received_at is null and received_business_date is null)
  )
);

create unique index incomes_user_request_unique on public.incomes (user_id, request_id);
create unique index incomes_series_date_unique
  on public.incomes (parent_recurring_id, scheduled_date)
  where parent_recurring_id is not null;
create index incomes_user_scheduled_idx on public.incomes (user_id, scheduled_date);
create index incomes_user_state_idx on public.incomes (user_id, state);
create index incomes_recurring_roots_idx on public.incomes (user_id)
  where is_recurring and parent_recurring_id is null;

-- ---------------------------------------------------------------------------
-- Notifications and push subscriptions
-- ---------------------------------------------------------------------------

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  installment_id uuid references public.installments (id) on delete cascade,
  simple_account_id uuid references public.simple_accounts (id) on delete cascade,
  notification_type public.notification_type not null,
  title text not null,
  message text not null,
  details jsonb not null default '{}'::jsonb,
  is_read boolean not null default false,
  read_at timestamptz,
  push_sent_at timestamptz,
  email_sent_at timestamptz,
  push_error text,
  email_error text,
  created_at timestamptz not null default now(),
  constraint notifications_single_target check (
    num_nonnulls(installment_id, simple_account_id) = 1
  ),
  constraint notifications_read_consistency check (
    (is_read and read_at is not null) or (not is_read and read_at is null)
  )
);

create unique index notifications_installment_event_unique
  on public.notifications (installment_id, notification_type)
  where installment_id is not null;
create unique index notifications_simple_account_event_unique
  on public.notifications (simple_account_id, notification_type)
  where simple_account_id is not null;
create index notifications_user_unread_idx on public.notifications (user_id, is_read, created_at desc);

create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  user_agent text,
  created_at timestamptz not null default now(),
  last_used_at timestamptz
);

create index push_subscriptions_user_idx on public.push_subscriptions (user_id);

-- ---------------------------------------------------------------------------
-- Audit trail and automation diagnostics
-- ---------------------------------------------------------------------------

create table public.financial_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.users (id) on delete cascade,
  event_type public.financial_event_type not null,
  entity_type text,
  entity_id uuid,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index financial_events_user_created_idx on public.financial_events (user_id, created_at desc);

create table public.automation_runs (
  id uuid primary key default gen_random_uuid(),
  run_date date not null,
  status text not null default 'running',
  summary jsonb,
  error text,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  constraint automation_runs_status check (status in ('running', 'success', 'failed'))
);

-- ---------------------------------------------------------------------------
-- updated_at helper
-- ---------------------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger users_set_updated_at before update on public.users
  for each row execute function public.set_updated_at();
create trigger notification_preferences_set_updated_at before update on public.notification_preferences
  for each row execute function public.set_updated_at();
create trigger categories_set_updated_at before update on public.categories
  for each row execute function public.set_updated_at();
create trigger credits_set_updated_at before update on public.credits
  for each row execute function public.set_updated_at();
create trigger installments_set_updated_at before update on public.installments
  for each row execute function public.set_updated_at();
create trigger simple_accounts_set_updated_at before update on public.simple_accounts
  for each row execute function public.set_updated_at();
create trigger incomes_set_updated_at before update on public.incomes
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Profile provisioning from Supabase Auth
-- ---------------------------------------------------------------------------

create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_first text;
  v_last text;
  v_full text;
begin
  v_full := coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', '');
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

  insert into public.users (id, email, first_name, last_name, avatar_url)
  values (
    new.id,
    coalesce(new.email, ''),
    v_first,
    v_last,
    nullif(new.raw_user_meta_data ->> 'avatar_url', '')
  )
  on conflict (id) do nothing;

  insert into public.notification_preferences (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_auth_user();

create or replace function public.handle_auth_user_updated()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  update public.users
  set email = coalesce(new.email, public.users.email)
  where id = new.id;
  return new;
end;
$$;

create trigger on_auth_user_updated
  after update of email on auth.users
  for each row execute function public.handle_auth_user_updated();

-- ---------------------------------------------------------------------------
-- Immutability guards
-- ---------------------------------------------------------------------------

create or replace function public.prevent_mutation()
returns trigger
language plpgsql
as $$
begin
  raise exception 'IMMUTABLE_RECORD' using
    detail = 'Financial history records cannot be modified or deleted.';
end;
$$;

create trigger payments_immutable
  before update or delete on public.payments
  for each row execute function public.prevent_mutation();

create trigger financial_events_immutable
  before update or delete on public.financial_events
  for each row execute function public.prevent_mutation();

-- ---------------------------------------------------------------------------
-- Ownership validation for payments (defense in depth; writes only via RPC)
-- ---------------------------------------------------------------------------

create or replace function public.validate_payment_target()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_owner uuid;
  v_expected numeric;
begin
  if new.installment_id is not null then
    select i.user_id, i.total_amount into v_owner, v_expected
    from public.installments i where i.id = new.installment_id;
    if v_owner is null or v_owner <> new.user_id then
      raise exception 'INVALID_PAYMENT_TARGET';
    end if;
    if new.amount <> v_expected then
      raise exception 'INSTALLMENT_AMOUNT_MISMATCH';
    end if;
  elsif new.simple_account_id is not null then
    select a.user_id into v_owner
    from public.simple_accounts a where a.id = new.simple_account_id;
    if v_owner is null or v_owner <> new.user_id then
      raise exception 'INVALID_PAYMENT_TARGET';
    end if;
  else
    select c.user_id into v_owner
    from public.credits c where c.id = new.credit_id;
    if v_owner is null or v_owner <> new.user_id then
      raise exception 'INVALID_PAYMENT_TARGET';
    end if;
  end if;
  return new;
end;
$$;

create trigger payments_validate_target
  before insert on public.payments
  for each row execute function public.validate_payment_target();

-- ---------------------------------------------------------------------------
-- Category consistency guards
-- ---------------------------------------------------------------------------

create or replace function public.guard_category_update()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if old.is_system and (new.name <> old.name or new.entity_scope <> old.entity_scope or not new.is_system) then
    raise exception 'SYSTEM_CATEGORY_IMMUTABLE';
  end if;

  if new.entity_scope <> old.entity_scope and exists (
    select 1 from public.credits c where c.category_id = old.id
    union all
    select 1 from public.simple_accounts a where a.category_id = old.id
    union all
    select 1 from public.incomes i where i.category_id = old.id
  ) then
    raise exception 'CATEGORY_SCOPE_IN_USE';
  end if;
  return new;
end;
$$;

create trigger categories_guard_update
  before update on public.categories
  for each row execute function public.guard_category_update();

create or replace function public.guard_hidden_category()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if not exists (
    select 1 from public.categories c where c.id = new.category_id and c.is_system
  ) then
    raise exception 'ONLY_SYSTEM_CATEGORIES_CAN_BE_HIDDEN';
  end if;
  return new;
end;
$$;

create trigger hidden_categories_guard
  before insert on public.hidden_categories
  for each row execute function public.guard_hidden_category();

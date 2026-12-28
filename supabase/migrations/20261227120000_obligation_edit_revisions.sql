-- Revisions protect the complete edit and delete payloads. A reprogramming
-- changes due_date, so even a round trip to the original date advances it.
alter table public.credits add column edit_revision bigint not null default 1;
alter table public.simple_accounts add column edit_revision bigint not null default 1;

create function public.advance_credit_edit_revision()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.edit_revision := old.edit_revision + case when row(
    new.title, new.creditor_name, new.description, new.category_id,
    new.principal_amount, new.interest_rate, new.rate_type,
    new.known_installment_amount, new.installment_count, new.start_date,
    new.first_due_date, new.mode
  ) is distinct from row(
    old.title, old.creditor_name, old.description, old.category_id,
    old.principal_amount, old.interest_rate, old.rate_type,
    old.known_installment_amount, old.installment_count, old.start_date,
    old.first_due_date, old.mode
  ) then 1 else 0 end;
  return new;
end;
$$;
revoke all on function public.advance_credit_edit_revision() from public, anon, authenticated, service_role;
create trigger credits_advance_edit_revision before update on public.credits
  for each row execute function public.advance_credit_edit_revision();

create function public.advance_simple_account_edit_revision()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.edit_revision := old.edit_revision + case when row(
    new.title, new.description, new.counterparty_name, new.category_id,
    new.type, new.initial_amount, new.due_date
  ) is distinct from row(
    old.title, old.description, old.counterparty_name, old.category_id,
    old.type, old.initial_amount, old.due_date
  ) then 1 else 0 end;
  return new;
end;
$$;
revoke all on function public.advance_simple_account_edit_revision() from public, anon, authenticated, service_role;
create trigger simple_accounts_advance_edit_revision before update on public.simple_accounts
  for each row execute function public.advance_simple_account_edit_revision();

create or replace view public.credits_decimal with (security_invoker = true) as
  select id, user_id, category_id, request_id, title, description, creditor_name,
    principal_amount::text as principal_amount, interest_rate::text as interest_rate,
    rate_type, installment_count, start_date, first_due_date, amortization_type,
    state, settled_at, settlement_total::text as settlement_total, created_at,
    updated_at, mode, known_installment_amount::text as known_installment_amount,
    edit_revision::text as edit_revision
  from public.credits;

create or replace view public.simple_accounts_decimal with (security_invoker = true) as
  select id, user_id, category_id, request_id, title, description,
    counterparty_name, type, initial_amount::text as initial_amount,
    remaining_balance::text as remaining_balance, initial_due_date, due_date,
    state, paid_at, paid_business_date, created_at, updated_at,
    edit_revision::text as edit_revision
  from public.simple_accounts;

drop function public.update_credit(uuid, text, text, text, uuid, numeric, numeric,
  public.rate_type, integer, date, date, public.credit_mode, numeric);
drop function public.delete_credit(uuid);
drop function public.update_simple_account(uuid, text, text, text, uuid,
  public.simple_account_type, numeric, date);
drop function public.delete_simple_account(uuid);

create function public.update_credit(
  p_credit_id uuid,
  p_title text,
  p_creditor_name text,
  p_description text,
  p_category_id uuid,
  p_principal numeric,
  p_interest_rate numeric,
  p_rate_type public.rate_type,
  p_installment_count integer,
  p_start_date date,
  p_first_due_date date,
  p_mode public.credit_mode,
  p_known_installment_amount numeric,
  p_expected_revision text
)
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_user_id uuid := public.require_user_id();
  v_credit public.credits%rowtype;
  v_schedule_changed boolean;
  v_plan record;
begin
  if p_expected_revision is null or p_expected_revision !~ '^[1-9][0-9]{0,18}$' then
    raise exception 'INVALID_CREDIT_DATA';
  end if;
  select * into v_credit from public.credits
  where id = p_credit_id and user_id = v_user_id for update;
  if not found then raise exception 'CREDIT_NOT_FOUND'; end if;
  if v_credit.edit_revision::text is distinct from p_expected_revision then
    raise exception 'CREDIT_EDIT_CONFLICT';
  end if;
  if v_credit.state <> 'active' then raise exception 'CREDIT_NOT_EDITABLE'; end if;
  if exists (
    select 1 from public.payments p join public.installments i on i.id = p.installment_id
    where i.credit_id = p_credit_id
    union all
    select 1 from public.payments p where p.credit_id = p_credit_id
  ) then raise exception 'CREDIT_HAS_PAYMENTS'; end if;
  if exists (select 1 from public.installments
    where credit_id = p_credit_id and state in ('paid', 'paid_late')
  ) then raise exception 'CREDIT_HAS_PAYMENTS'; end if;
  if p_mode is distinct from v_credit.mode then raise exception 'CREDIT_MODE_IMMUTABLE'; end if;
  if p_mode = 'KNOWN' and (p_start_date is null or not isfinite(p_start_date)
      or p_start_date > public.current_business_date() + 366) then
    raise exception 'INVALID_START_DATE';
  end if;
  perform public.validate_credit_mode(p_mode, p_known_installment_amount,
    p_principal, p_interest_rate, p_rate_type, p_installment_count);
  if (p_mode = 'CALCULATED' and (not public.valid_money(p_principal) or p_principal <= 0))
      or p_installment_count is null or p_installment_count < 1 or p_installment_count > 360
      or p_first_due_date <= p_start_date then
    raise exception 'INVALID_CREDIT_DATA';
  end if;
  perform public.assert_category(v_user_id, p_category_id, 'CREDIT');
  perform public.validate_credit_schedule_dates(p_first_due_date, p_installment_count);

  -- Normalization must precede the no-op check, but all financial guards above
  -- must still run even when there are no effective changes.
  if row(btrim(p_title), nullif(btrim(p_creditor_name), ''),
      nullif(btrim(p_description), ''), p_category_id, p_principal,
      p_interest_rate, p_rate_type, p_known_installment_amount,
      p_installment_count, p_start_date, p_first_due_date)
    is not distinct from row(v_credit.title, v_credit.creditor_name,
      v_credit.description, v_credit.category_id, v_credit.principal_amount,
      v_credit.interest_rate, v_credit.rate_type, v_credit.known_installment_amount,
      v_credit.installment_count, v_credit.start_date, v_credit.first_due_date) then
    return p_credit_id;
  end if;

  v_schedule_changed := row(p_known_installment_amount, p_principal,
    p_interest_rate, p_rate_type, p_installment_count, p_first_due_date)
    is distinct from row(v_credit.known_installment_amount, v_credit.principal_amount,
    v_credit.interest_rate, v_credit.rate_type, v_credit.installment_count, v_credit.first_due_date);
  if v_schedule_changed then
    delete from public.installments where credit_id = p_credit_id;
  end if;
  update public.credits
  set title = btrim(p_title),
      creditor_name = nullif(btrim(p_creditor_name), ''),
      description = nullif(btrim(p_description), ''),
      category_id = p_category_id,
      principal_amount = p_principal,
      interest_rate = p_interest_rate,
      rate_type = p_rate_type,
      known_installment_amount = p_known_installment_amount,
      installment_count = p_installment_count,
      start_date = p_start_date,
      first_due_date = p_first_due_date,
      state = 'active'
  where id = p_credit_id;
  if v_schedule_changed then
    for v_plan in
      select * from public.build_credit_schedule(
        p_mode, p_known_installment_amount, p_principal, p_interest_rate,
        p_rate_type, p_installment_count, p_first_due_date
      )
    loop
      insert into public.installments (
        credit_id, user_id, installment_number, due_date, principal_amount,
        interest_amount, total_amount, remaining_balance, state
      ) values (
        p_credit_id, v_user_id, v_plan.installment_number, v_plan.due_date,
        v_plan.principal_amount, v_plan.interest_amount, v_plan.total_amount,
        v_plan.remaining_balance, 'pending'
      );
    end loop;
  end if;
  perform public.record_financial_event(
    v_user_id, 'CREDIT_UPDATED', 'credit', p_credit_id,
    jsonb_build_object('principal', p_principal, 'installments', p_installment_count,
      'previous_start_date', v_credit.start_date, 'start_date', p_start_date,
      'previous_first_due_date', v_credit.first_due_date, 'first_due_date', p_first_due_date)
  );
  return p_credit_id;
end;
$$;
revoke all on function public.update_credit(uuid, text, text, text, uuid, numeric, numeric,
  public.rate_type, integer, date, date, public.credit_mode, numeric, text)
  from public, anon, authenticated, service_role;
grant execute on function public.update_credit(uuid, text, text, text, uuid, numeric, numeric,
  public.rate_type, integer, date, date, public.credit_mode, numeric, text) to authenticated;

create function public.delete_credit(p_credit_id uuid, p_expected_revision text)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_user_id uuid := public.require_user_id();
  v_credit public.credits%rowtype;
begin
  if p_expected_revision is null or p_expected_revision !~ '^[1-9][0-9]{0,18}$' then
    raise exception 'INVALID_CREDIT_DATA';
  end if;
  select * into v_credit from public.credits
  where id = p_credit_id and user_id = v_user_id for update;
  if not found then raise exception 'CREDIT_NOT_FOUND'; end if;
  if v_credit.edit_revision::text is distinct from p_expected_revision then
    raise exception 'CREDIT_DELETE_CONFLICT';
  end if;
  if v_credit.state <> 'active' then raise exception 'CREDIT_NOT_DELETABLE'; end if;
  if exists (
    select 1 from public.payments p join public.installments i on i.id = p.installment_id
    where i.credit_id = p_credit_id
    union all
    select 1 from public.payments p where p.credit_id = p_credit_id
  ) then raise exception 'CREDIT_HAS_PAYMENTS'; end if;
  perform public.record_financial_event(
    v_user_id, 'CREDIT_DELETED', 'credit', p_credit_id, '{}'::jsonb
  );
  delete from public.credits where id = p_credit_id;
end;
$$;
revoke all on function public.delete_credit(uuid, text)
  from public, anon, authenticated, service_role;
grant execute on function public.delete_credit(uuid, text) to authenticated;

create function public.update_simple_account(
  p_account_id uuid,
  p_title text,
  p_description text,
  p_counterparty_name text,
  p_category_id uuid,
  p_type public.simple_account_type,
  p_amount numeric,
  p_due_date date,
  p_expected_revision text
)
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_user_id uuid := public.require_user_id();
  v_today date := public.current_business_date();
  v_account public.simple_accounts%rowtype;
  v_has_reschedules boolean;
begin
  if p_expected_revision is null or p_expected_revision !~ '^[1-9][0-9]{0,18}$' then
    raise exception 'INVALID_SIMPLE_ACCOUNT_DATA';
  end if;
  select * into v_account from public.simple_accounts
  where id = p_account_id and user_id = v_user_id for update;
  if not found then raise exception 'SIMPLE_ACCOUNT_NOT_FOUND'; end if;
  if v_account.edit_revision::text is distinct from p_expected_revision then
    raise exception 'SIMPLE_ACCOUNT_EDIT_CONFLICT';
  end if;
  if v_account.state = 'paid' or v_account.remaining_balance < v_account.initial_amount then
    raise exception 'SIMPLE_ACCOUNT_HAS_PAYMENTS';
  end if;
  if exists (select 1 from public.payments where simple_account_id = p_account_id) then
    raise exception 'SIMPLE_ACCOUNT_HAS_PAYMENTS';
  end if;
  if not public.valid_money(p_amount) or p_amount <= 0 or p_due_date is null then
    raise exception 'INVALID_SIMPLE_ACCOUNT_DATA';
  end if;
  if p_due_date is distinct from v_account.due_date then
    raise exception 'USE_RESCHEDULE_FOR_DUE_DATE_CHANGE';
  end if;
  select exists (select 1 from public.rescheduling_records
    where simple_account_id = p_account_id) into v_has_reschedules;
  if v_has_reschedules and (p_type is distinct from v_account.type
      or p_amount is distinct from v_account.initial_amount) then
    raise exception 'RESCHEDULED_ACCOUNT_TERMS_IMMUTABLE';
  end if;
  perform public.assert_category(v_user_id, p_category_id, 'SIMPLE_ACCOUNT');

  if row(btrim(p_title), nullif(btrim(p_description), ''),
      nullif(btrim(p_counterparty_name), ''), p_category_id, p_type, p_amount, p_due_date)
    is not distinct from row(v_account.title, v_account.description,
      v_account.counterparty_name, v_account.category_id, v_account.type,
      v_account.initial_amount, v_account.due_date) then
    return p_account_id;
  end if;

  update public.simple_accounts
  set title = btrim(p_title),
      description = nullif(btrim(p_description), ''),
      counterparty_name = nullif(btrim(p_counterparty_name), ''),
      category_id = p_category_id,
      type = p_type,
      initial_amount = p_amount,
      remaining_balance = case when v_has_reschedules then v_account.remaining_balance else p_amount end,
      state = case
        when v_has_reschedules then v_account.state
        when p_due_date < v_today then 'overdue'::public.simple_account_state
        else 'pending'::public.simple_account_state
      end
  where id = p_account_id;
  perform public.record_financial_event(
    v_user_id, 'SIMPLE_ACCOUNT_UPDATED', 'simple_account', p_account_id,
    jsonb_build_object('amount', p_amount)
  );
  return p_account_id;
end;
$$;
revoke all on function public.update_simple_account(uuid, text, text, text, uuid,
  public.simple_account_type, numeric, date, text)
  from public, anon, authenticated, service_role;
grant execute on function public.update_simple_account(uuid, text, text, text, uuid,
  public.simple_account_type, numeric, date, text) to authenticated;

create function public.delete_simple_account(p_account_id uuid, p_expected_revision text)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_user_id uuid := public.require_user_id();
  v_account public.simple_accounts%rowtype;
begin
  if p_expected_revision is null or p_expected_revision !~ '^[1-9][0-9]{0,18}$' then
    raise exception 'INVALID_SIMPLE_ACCOUNT_DATA';
  end if;
  select * into v_account from public.simple_accounts
  where id = p_account_id and user_id = v_user_id for update;
  if not found then raise exception 'SIMPLE_ACCOUNT_NOT_FOUND'; end if;
  if v_account.edit_revision::text is distinct from p_expected_revision then
    raise exception 'SIMPLE_ACCOUNT_DELETE_CONFLICT';
  end if;
  if v_account.state = 'paid' or exists (
    select 1 from public.payments where simple_account_id = p_account_id
  ) then raise exception 'SIMPLE_ACCOUNT_HAS_PAYMENTS'; end if;
  perform public.record_financial_event(
    v_user_id, 'SIMPLE_ACCOUNT_DELETED', 'simple_account', p_account_id, '{}'::jsonb
  );
  delete from public.simple_accounts where id = p_account_id;
end;
$$;
revoke all on function public.delete_simple_account(uuid, text)
  from public, anon, authenticated, service_role;
grant execute on function public.delete_simple_account(uuid, text) to authenticated;

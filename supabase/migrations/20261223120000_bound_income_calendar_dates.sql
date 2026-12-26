-- Match the application's four-digit Gregorian dates. A validated constraint
-- intentionally rejects deployment if existing rows require reconciliation.
alter table public.incomes
  add constraint incomes_calendar_dates_valid check (
    least(scheduled_date, received_business_date, recurrence_anchor, generated_period, generated_through)
      >= date '0001-01-01'
    and greatest(scheduled_date, received_business_date, recurrence_anchor, generated_period, generated_through)
      <= date '9999-12-31'
  );

-- NULL means there is no representable next period. Guard the inputs before
-- helpers that use timestamp arithmetic or extract integer calendar fields.
create or replace function public.next_series_occurrence(
  p_anchor date,
  p_last date,
  p_frequency public.recurring_frequency
)
returns date language sql immutable set search_path = public, pg_temp as $$
  select case when next_date between date '0001-01-01' and date '9999-12-31'
    then next_date end
  from (
    select case
      when p_anchor between date '0001-01-01' and date '9999-12-31'
        and p_last between p_anchor and date '9999-12-31'
        and p_frequency is not null
      then case when p_frequency = 'MONTHLY' then public.add_months(p_anchor,
        (extract(year from p_last)::int - extract(year from p_anchor)::int) * 12
        + extract(month from p_last)::int - extract(month from p_anchor)::int + 1)
      else public.next_occurrence(p_last, p_frequency) end
    end as next_date
  ) candidate;
$$;

create or replace function public.generate_recurring_incomes(
  p_today date,
  p_horizon_days integer default 30,
  p_user_id uuid default null
)
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_root public.incomes%rowtype;
  v_last date;
  v_next date;
  v_new_id uuid;
  v_count integer := 0;
  v_iterations integer;
  v_horizon integer := greatest(0, least(coalesce(p_horizon_days, 30), 90));
begin
  for v_root in
    select *
    from public.incomes
    where is_recurring
      and parent_recurring_id is null
      and (p_user_id is null or user_id = p_user_id)
      -- Also isolate invalid legacy roots if the date constraint is absent.
      and least(scheduled_date, received_business_date, recurrence_anchor, generated_period, generated_through)
        >= date '0001-01-01'
      and greatest(scheduled_date, received_business_date, recurrence_anchor, generated_period, generated_through)
        <= date '9999-12-31'
      -- Filter before locking; uninitialized roots still need a cursor.
      and (
        generated_through is null
        or public.next_series_occurrence(
          recurrence_anchor, generated_through, recurring_frequency
        ) <= p_today + v_horizon
      )
    order by id
    for update
  loop
    v_last := coalesce(v_root.generated_through, v_root.recurrence_anchor);
    v_next := public.next_series_occurrence(v_root.recurrence_anchor, v_last, v_root.recurring_frequency);
    v_iterations := 0;

    while v_next <= p_today + v_horizon and v_iterations < 500 loop
      insert into public.incomes (
        user_id, category_id, title, description, amount, is_recurring,
        recurring_frequency, parent_recurring_id, generated_period, scheduled_date, state
      )
      select
        v_root.user_id, v_root.category_id, v_root.title, v_root.description,
        v_root.amount, true, v_root.recurring_frequency, v_root.id, v_next, v_next, 'pending'::public.income_state
      where not exists (
        select 1 from public.financial_events e
        where e.user_id = v_root.user_id and e.event_type = 'INCOME_GENERATED'
          and e.details->>'parent_recurring_id' = v_root.id::text
          and e.details->>'scheduled_date' = to_char(v_next, 'YYYY-MM-DD')
      )
      on conflict do nothing
      returning id into v_new_id;

      if v_new_id is not null then
        v_count := v_count + 1;
        perform public.record_financial_event(
          v_root.user_id, 'INCOME_GENERATED', 'income', v_new_id,
          jsonb_build_object(
            'parent_recurring_id', v_root.id,
            'scheduled_date', v_next,
            'amount', v_root.amount
          )
        );
        v_new_id := null;
      end if;

      v_last := v_next;
      v_next := public.next_series_occurrence(v_root.recurrence_anchor, v_last, v_root.recurring_frequency);
      v_iterations := v_iterations + 1;
    end loop;

    update public.incomes
    set generated_through = v_last,
        last_generated_at = now()
    where id = v_root.id
      and generated_through is distinct from v_last;
  end loop;

  return v_count;
end;
$$;

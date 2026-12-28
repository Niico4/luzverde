create function public.get_income_list_snapshot(
  p_state text,
  p_type text,
  p_page integer,
  p_page_size integer
)
returns jsonb
language sql stable security invoker set search_path = public, pg_temp
as $$
  with parameters as materialized (
    select coalesce((p_page::bigint - 1) * p_page_size, 0) / (
      case when p_state in ('all', 'pending', 'received')
        and p_type in ('all', 'single', 'recurring')
        and p_page between 1 and 2147483647
        and p_page_size between 1 and 100
        and (p_page::bigint - 1) * p_page_size <= 2147483647
      then 1 else 0 end
    ) as row_offset
  ),
  clock as (select public.current_business_date() as today),
  totals as (
    select count(*)::integer as total_count,
      count(*) filter (where i.state = 'pending')::integer as pending_count,
      count(*) filter (where i.state = 'pending' and i.scheduled_date < clock.today)::integer
        as overdue_count,
      coalesce(sum(i.amount) filter (where i.state = 'pending'), 0.00)::text
        as pending_amount,
      coalesce(sum(i.amount) filter (
        where i.state = 'pending' and i.scheduled_date < clock.today
      ), 0.00)::text as overdue_amount,
      coalesce(sum(i.amount) filter (
        where i.state = 'received'
          and coalesce(i.received_business_date, i.scheduled_date)
            between date_trunc('month', clock.today::timestamp)::date and clock.today
      ), 0.00)::text as received_this_month
    from public.incomes i cross join clock
  ),
  filtered_total as (
    select count(*)::integer as filtered_count
    from public.incomes i
    where (p_state = 'all' or i.state::text = p_state)
      and (p_type = 'all' or (
        i.is_recurring or i.generated_period is not null or i.recurrence_anchor is not null
      ) = (p_type = 'recurring'))
  ),
  visible as (
    select i.id, i.title, i.amount::text as amount, i.scheduled_date,
      i.state, i.is_recurring, i.generated_period, i.recurrence_anchor,
      i.recurring_frequency, i.category_id
    from public.incomes i
    where (p_state = 'all' or i.state::text = p_state)
      and (p_type = 'all' or (
        i.is_recurring or i.generated_period is not null or i.recurrence_anchor is not null
      ) = (p_type = 'recurring'))
    order by (i.state = 'received'), 
      case when i.state = 'pending' then i.scheduled_date end asc,
      case when i.state = 'received' then i.scheduled_date end desc,
      i.id desc
    limit p_page_size offset (select row_offset from parameters)
  )
  select jsonb_build_object(
    'today', clock.today,
    'summary', jsonb_build_object(
      'received_this_month', totals.received_this_month,
      'pending_amount', totals.pending_amount,
      'overdue_amount', totals.overdue_amount,
      'pending_count', totals.pending_count,
      'overdue_count', totals.overdue_count
    ),
    'total_count', totals.total_count,
    'filtered_count', filtered_total.filtered_count,
    'page', p_page,
    'page_size', p_page_size,
    'rows', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', v.id, 'title', v.title, 'amount', v.amount,
        'scheduled_date', v.scheduled_date, 'state', v.state,
        'is_recurring', v.is_recurring or v.generated_period is not null
          or v.recurrence_anchor is not null,
        'frequency', v.recurring_frequency, 'category_name', c.name
      ) order by (v.state = 'received'),
        case when v.state = 'pending' then v.scheduled_date end asc,
        case when v.state = 'received' then v.scheduled_date end desc,
        v.id desc)
      from visible v left join public.categories c on c.id = v.category_id
    ), '[]'::jsonb)
  )
  from clock cross join totals cross join filtered_total cross join parameters;
$$;

revoke all on function public.get_income_list_snapshot(text, text, integer, integer)
  from public, anon, authenticated, service_role;
grant execute on function public.get_income_list_snapshot(text, text, integer, integer)
  to authenticated;

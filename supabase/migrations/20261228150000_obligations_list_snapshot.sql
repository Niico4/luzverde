create function public.get_obligations_list_snapshot(
  p_view text, p_status text, p_direction text, p_sort text,
  p_search text, p_page integer, p_page_size integer
)
returns jsonb
language sql stable security invoker set search_path = public, pg_temp
as $$
  with parameters as materialized (
    select coalesce((p_page::bigint - 1) * p_page_size, 0) / (
      case when p_view in ('all','credits','accounts')
        and p_status is not null and p_direction is not null
        and p_sort is not null and p_search is not null
        and char_length(p_search) <= 120
        and p_page between 1 and 2147483647
        and p_page_size between 1 and 100
        and (p_page::bigint - 1) * p_page_size <= 2147483647
        and (
          (p_view = 'all' and p_status in ('all','overdue','today','upcoming')
            and p_direction in ('all','OUTFLOW','INFLOW')
            and p_sort in ('asc','desc') and p_search = '')
          or (p_view = 'credits' and p_status in ('all','active','completed','liquidated')
            and p_direction = 'all' and p_sort = 'asc' and p_search = '')
          or (p_view = 'accounts'
            and p_status in ('all','pending','overdue','rescheduled','paid')
            and p_direction in ('all','ACCOUNT_PAYABLE','ACCOUNT_RECEIVABLE')
            and p_sort = 'asc')
        )
      then 1 else 0 end
    ) as row_offset,
    regexp_replace(normalize(lower(btrim(p_search)), NFD), U&'[\0300-\036F]', '', 'g')
      as search
  ),
  clock as (select public.current_business_date() as today),
  credit_open as (
    select i.id, i.credit_id, i.installment_number, i.due_date, i.total_amount
    from public.installments i join public.credits c on c.id = i.credit_id
    where c.state = 'active' and i.state in ('pending','overdue')
  ),
  account_open as (
    select a.id, a.type, a.state, a.remaining_balance, a.due_date
    from public.simple_accounts a
    where a.state <> 'paid' and a.remaining_balance > 0
  ),
  credit_totals as (
    select coalesce(sum(total_amount),0.00) as payable,
      coalesce(sum(total_amount) filter (where due_date < clock.today),0.00) as overdue
    from credit_open cross join clock
  ),
  account_totals as (
    select
      coalesce(sum(remaining_balance) filter (where type='ACCOUNT_PAYABLE'),0.00) as payable,
      coalesce(sum(remaining_balance) filter (where type='ACCOUNT_RECEIVABLE'),0.00) as receivable,
      coalesce(sum(remaining_balance) filter (
        where type='ACCOUNT_PAYABLE' and due_date < clock.today),0.00) as overdue_payable,
      coalesce(sum(remaining_balance) filter (
        where type='ACCOUNT_RECEIVABLE' and due_date < clock.today),0.00) as overdue_receivable
    from account_open cross join clock
  ),
  candidates as (
    select 'installment'::text as kind, i.id, i.due_date, 'OUTFLOW'::text as direction,
      null::text as state, null::timestamptz as created_at,
      0 as source_rank
    from credit_open i where p_view = 'all'
    union all
    select 'account', a.id, a.due_date,
      case when a.type='ACCOUNT_RECEIVABLE' then 'INFLOW' else 'OUTFLOW' end,
      a.state::text, null::timestamptz, 1
    from account_open a where p_view = 'all'
    union all
    select 'credit', c.id, null::date, null::text, c.state::text, c.created_at, 0
    from public.credits c where p_view = 'credits'
    union all
    select 'account', a.id, a.due_date, a.type::text, a.state::text,
      null::timestamptz, 0
    from public.simple_accounts a where p_view = 'accounts'
  ),
  scoped as (
    select c.*
    from candidates c cross join clock
    where p_view = 'all' and c.kind in ('installment','account')
        and (p_direction = 'all' or c.direction=p_direction)
        and (p_status = 'all'
          or (p_status = 'overdue' and c.due_date < clock.today)
          or (p_status = 'today' and c.due_date = clock.today)
          or (p_status = 'upcoming' and c.due_date > clock.today))
    union all
    select c.* from candidates c
    where p_view = 'credits' and c.kind='credit'
      and (p_status = 'all' or c.state=p_status)
    union all
    select c.*
    from candidates c cross join clock cross join parameters p
    join public.simple_accounts a on a.id=c.id
    left join public.categories cat on cat.id=a.category_id
    where p_view = 'accounts' and c.kind='account'
        and (p_direction = 'all' or c.direction=p_direction)
        and (p_status = 'all' or
          (case when c.state = 'paid' then 'paid'
            when c.due_date < clock.today then 'overdue'
            when c.state = 'rescheduled' then 'rescheduled'
            else 'pending' end) = p_status)
        and (p.search = '' or
          regexp_replace(normalize(lower(a.title), NFD), U&'[\0300-\036F]', '', 'g')
            like '%' || replace(replace(replace(p.search, '\', '\\'), '%', '\%'), '_', '\_') || '%' escape '\'
          or regexp_replace(normalize(lower(coalesce(a.counterparty_name,'')), NFD),
            U&'[\0300-\036F]', '', 'g')
            like '%' || replace(replace(replace(p.search, '\', '\\'), '%', '\%'), '_', '\_') || '%' escape '\'
          or regexp_replace(normalize(lower(coalesce(cat.name,'')), NFD),
            U&'[\0300-\036F]', '', 'g')
            like '%' || replace(replace(replace(p.search, '\', '\\'), '%', '\%'), '_', '\_') || '%' escape '\')
  ),
  counts as (
    select
      case p_view
        when 'all' then (select count(*) from credit_open)+(select count(*) from account_open)
        when 'credits' then (select count(*) from public.credits)
        else (select count(*) from public.simple_accounts)
      end::integer as total_count,
      (select count(*) from scoped)::integer as filtered_count
  ),
  page_rows as materialized (
    select c.*
    from scoped c
    order by
      case when p_view='all' and p_sort='asc' then c.due_date end asc,
      case when p_view='all' and p_sort='desc' then c.due_date end desc,
      case when p_view='all' then (c.direction='INFLOW')::integer end asc,
      case when p_view='credits' then c.created_at end desc,
      case when p_view='accounts' then c.due_date end asc,
      c.source_rank asc, c.id asc
    limit p_page_size offset (select row_offset from parameters)
  ),
  rendered as (
    select p.kind, p.id, p.direction, p.due_date,
      case when p.kind='installment' then jsonb_build_object(
        'kind','installment','id',p.id,'credit_id',cr.id,'title',cr.title,
        'amount',ins.total_amount::text,'due_date',ins.due_date,
        'installment_number',ins.installment_number,'installment_count',cr.installment_count
      )
      when p.kind='credit' then jsonb_build_object(
        'kind','credit','id',cr.id,'title',cr.title,'creditor_name',cr.creditor_name,
        'installment_count',cr.installment_count,'state',cr.state,
        'pending_balance',coalesce(s.pending_balance,0.00)::text,
        'paid_count',coalesce(s.paid_count,0),
        'installments_count',coalesce(s.installments_count,0),
        'next_installment',case when s.next_id is not null then jsonb_build_object(
          'id',s.next_id,'installment_number',s.next_number,
          'due_date',s.next_due_date,'total_amount',s.next_amount::text
        ) end
      )
      else jsonb_build_object(
        'kind','account','id',a.id,'title',a.title,
        'counterparty_name',a.counterparty_name,'type',a.type,'state',a.state,
        'initial_amount',a.initial_amount::text,
        'remaining_balance',a.remaining_balance::text,'due_date',a.due_date
      ) end || jsonb_build_object('category_name',cat.name) as data,
      p.created_at, p.source_rank
    from page_rows p
    left join public.installments ins on p.kind='installment' and ins.id=p.id
    left join public.credits cr on
      (p.kind='credit' and cr.id=p.id) or (p.kind='installment' and cr.id=ins.credit_id)
    left join public.simple_accounts a on p.kind='account' and a.id=p.id
    left join public.categories cat on cat.id=coalesce(cr.category_id,a.category_id)
    left join lateral (
      select count(*)::integer as installments_count,
        count(*) filter (where i.state in ('paid','paid_late'))::integer as paid_count,
        coalesce(sum(i.total_amount) filter (where i.state in ('pending','overdue')),0.00)
          as pending_balance,
        (array_agg(i.id order by i.due_date,i.id) filter (
          where i.state in ('pending','overdue')))[1] as next_id,
        (array_agg(i.installment_number order by i.due_date,i.id) filter (
          where i.state in ('pending','overdue')))[1] as next_number,
        (array_agg(i.due_date order by i.due_date,i.id) filter (
          where i.state in ('pending','overdue')))[1] as next_due_date,
        (array_agg(i.total_amount order by i.due_date,i.id) filter (
          where i.state in ('pending','overdue')))[1] as next_amount
      from public.installments i where p.kind='credit' and i.credit_id=p.id
    ) s on p.kind='credit'
  )
  select jsonb_build_object(
    'today',clock.today,
    'summary',jsonb_build_object(
      'payable', (credit_totals.payable+account_totals.payable)::text,
      'receivable', account_totals.receivable::text,
      'overdue_payable', (credit_totals.overdue+account_totals.overdue_payable)::text,
      'overdue_receivable', account_totals.overdue_receivable::text
    ),
    'total_count', counts.total_count, 'filtered_count', counts.filtered_count,
    'page',p_page,'page_size',p_page_size,
    'rows',coalesce((
      select jsonb_agg(r.data order by
        case when p_view='all' and p_sort='asc' then r.due_date end asc,
        case when p_view='all' and p_sort='desc' then r.due_date end desc,
        case when p_view='all' then (r.direction='INFLOW')::integer end asc,
        case when p_view='credits' then r.created_at end desc,
        case when p_view='accounts' then r.due_date end asc,
        r.source_rank asc,r.id asc)
      from rendered r
    ),'[]'::jsonb)
  )
  from clock cross join credit_totals cross join account_totals cross join counts
    cross join parameters;
$$;

revoke all on function public.get_obligations_list_snapshot(text,text,text,text,text,integer,integer)
  from public, anon, authenticated, service_role;
grant execute on function public.get_obligations_list_snapshot(text,text,text,text,text,integer,integer)
  to authenticated;

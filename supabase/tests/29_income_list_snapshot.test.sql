begin;
set local search_path = public, extensions;
select no_plan();
select gen_random_uuid() as owner, gen_random_uuid() as other,
  gen_random_uuid() as sid, gen_random_uuid() as other_sid \gset
insert into auth.users(id,email,raw_user_meta_data)
values (:'owner', :'owner' || '@income-list.test',
  '{"legal":{"adult":true,"accepted":true,"authorized":true,"terms":"1","privacy":"1"}}'),
  (:'other', :'other' || '@income-list.test',
  '{"legal":{"adult":true,"accepted":true,"authorized":true,"terms":"1","privacy":"1"}}');
insert into auth.sessions(id,user_id) values (:'sid', :'owner'), (:'other_sid', :'other');
select set_config('request.jwt.claims', json_build_object(
  'sub', :'owner', 'session_id', :'sid', 'role', 'authenticated')::text, true);
set local role authenticated;

-- Dates straddle the Bogotá month boundary; equal dates test the UUID tie break.
select public.create_income('Pendiente',null,null,10,public.current_business_date()-1,
  false,null,false,gen_random_uuid());
select public.create_income('Atrasado',null,null,20,public.current_business_date()-1,
  false,null,false,gen_random_uuid());
select public.create_income('Recibido',null,null,30,public.current_business_date(),
  false,null,true,gen_random_uuid());
select public.create_income('Recurrente',null,null,40,public.current_business_date()+1,
  true,'MONTHLY',false,gen_random_uuid());

select is((public.get_income_list_snapshot('all','all',1,25)->>'total_count')::integer,
  4,'global count covers all rows');
select is((public.get_income_list_snapshot('all','all',1,25)->'summary'->>'pending_count')::integer,
  3,'pending count is global');
select is(public.get_income_list_snapshot('all','all',1,25)->'summary'->>'pending_amount',
  '70.00','pending sum retains cents');
select is(public.get_income_list_snapshot('all','all',1,25)->'summary'->>'received_this_month',
  '30.00','received sum uses business date');
select is(public.get_income_list_snapshot('all','all',1,25)->'summary'->>'overdue_amount',
  '30.00','overdue sum excludes future dates');
select is((public.get_income_list_snapshot('all','all',1,25)->'summary'->>'overdue_count')::integer,
  2,'overdue count excludes future dates');

select is((public.get_income_list_snapshot(state_filter,type_filter,1,25)->>'filtered_count')::integer,
  expected, 'state and type combination ' || state_filter || '/' || type_filter)
from (values
  ('all','all',4), ('all','single',3), ('all','recurring',1),
  ('pending','all',3), ('pending','single',2), ('pending','recurring',1),
  ('received','all',1), ('received','single',1), ('received','recurring',0)
) filters(state_filter,type_filter,expected);

select is((public.get_income_list_snapshot('all','all',1,2)->'rows'->0->>'id'),
  (select id::text from public.incomes
    where title in ('Pendiente','Atrasado') order by id desc limit 1),
  'pending same-date UUID descending');
select is((public.get_income_list_snapshot('all','all',2,2)->'rows'->0->>'title'),
  'Recurrente','last pending row precedes received row');
select is((public.get_income_list_snapshot('all','all',2,2)->'rows'->1->>'title'),
  'Recibido','received rows follow pending rows');
select is(jsonb_array_length(public.get_income_list_snapshot('all','all',3,2)->'rows'),
  0,'out-of-range page is empty with totals retained');
select is((public.get_income_list_snapshot('all','all',3,2)->>'total_count')::integer,
  4,'empty page still returns global count');
select is((public.get_income_list_snapshot('all','all',1,2)->'rows'->0 ? 'edit_revision'),
  false,'page excludes detail revision');
select is(
  public.get_income_list_snapshot('all','all',1,25)->'summary'->>'pending_amount',
  (select sum((income->>'amount')::numeric)::text
    from jsonb_array_elements(public.get_income_snapshot()->'incomes') income
    where income->>'state' = 'pending'),
  'global pending amount matches the legacy snapshot');
select is(
  public.get_income_list_snapshot('all','all',1,25)->'summary'->>'received_this_month',
  (select sum((income->>'amount')::numeric)::text
    from jsonb_array_elements(public.get_income_snapshot()->'incomes') income
    where income->>'state' = 'received'
      and coalesce(income->>'received_business_date',income->>'scheduled_date')
        between date_trunc('month',public.current_business_date()::timestamp)::date::text
          and public.current_business_date()::text),
  'month total matches the legacy snapshot');
select is(has_function_privilege('anon',
  'public.get_income_list_snapshot(text,text,integer,integer)','EXECUTE'),false,
  'anonymous execute is forbidden');
select is(has_function_privilege('authenticated',
  'public.get_income_snapshot()','EXECUTE'),true,'old snapshot retains permission');

select throws_ok($$select public.get_income_list_snapshot('invalid','all',1,25)$$,
  '22012','division by zero','invalid state is rejected');
select throws_ok($$select public.get_income_list_snapshot('all','invalid',1,25)$$,
  '22012','division by zero','invalid type is rejected');
select throws_ok($$select public.get_income_list_snapshot('all','all',0,25)$$,
  '22012','division by zero','page zero is rejected');
select throws_ok($$select public.get_income_list_snapshot('all','all',1,101)$$,
  '22012','division by zero','excessive page size is rejected');
select throws_ok($$select public.get_income_list_snapshot('all','all',85899347,25)$$,
  '22012','division by zero','unsafe offset is rejected');
select throws_ok($$select public.get_income_list_snapshot(null,'all',1,25)$$,
  '22012','division by zero','null state is rejected');
select throws_ok($$select public.get_income_list_snapshot('all','all',null,25)$$,
  '22012','division by zero','null page cannot remove pagination');
select throws_ok($$select public.get_income_list_snapshot('all','all',1,null)$$,
  '22012','division by zero','null size cannot remove limit');

reset role;
insert into public.incomes(user_id,title,amount,scheduled_date,state,received_at,
  received_business_date)
values
  (:'owner','Mes anterior',0.01,date_trunc('month',public.current_business_date()::timestamp)::date,
    'received',now(),(date_trunc('month',public.current_business_date()::timestamp)::date-1)),
  (:'owner','Primer día',0.02,date_trunc('month',public.current_business_date()::timestamp)::date,
    'received',now(),date_trunc('month',public.current_business_date()::timestamp)::date);
insert into public.incomes(user_id,title,amount,scheduled_date,is_recurring,
  recurring_frequency,parent_recurring_id,generated_period,recurrence_anchor)
select :'owner','Ocurrencia generada',0.03,public.current_business_date()+2,true,
  'MONTHLY',id,public.current_business_date()+2,public.current_business_date()+1
from public.incomes where user_id=:'owner' and title='Recurrente';
set local role authenticated;
select is((public.get_income_list_snapshot('all','all',1,25)->'summary'->>'received_this_month'),
  '30.02','previous month excluded and first day included');
select is((public.get_income_list_snapshot('all','recurring',1,25)->>'filtered_count')::integer,
  2,'generated occurrence belongs to recurring filter');
select is((public.get_income_list_snapshot('all','all',1,25)->'summary'->>'pending_amount'),
  '70.03','generated occurrence is included in pending summary');

select set_config('request.jwt.claims', json_build_object(
  'sub', :'other', 'session_id', :'other_sid', 'role', 'authenticated')::text, true);
select is((public.get_income_list_snapshot('all','all',1,25)->>'total_count')::integer,
  0,'second user cannot see first user totals');
select is(jsonb_array_length(public.get_income_list_snapshot('all','all',1,25)->'rows'),
  0,'second user cannot see first user rows');

select * from finish();
rollback;

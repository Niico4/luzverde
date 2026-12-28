begin;
set local search_path=public,extensions;
select no_plan();
select gen_random_uuid() as owner,gen_random_uuid() as other,
  gen_random_uuid() as sid,gen_random_uuid() as other_sid \gset
insert into auth.users(id,email,raw_user_meta_data) values
  (:'owner',:'owner'||'@obligations-list.test',
    '{"legal":{"adult":true,"accepted":true,"authorized":true,"terms":"1","privacy":"1"}}'),
  (:'other',:'other'||'@obligations-list.test',
    '{"legal":{"adult":true,"accepted":true,"authorized":true,"terms":"1","privacy":"1"}}');
insert into auth.sessions(id,user_id) values (:'sid',:'owner'),(:'other_sid',:'other');
select set_config('request.jwt.claims',json_build_object(
  'sub',:'owner','session_id',:'sid','role','authenticated')::text,true);
set local role authenticated;
select public.create_credit('Crédito abierto','Banco',null,null,120,0,'PERIODIC',3,
  public.current_business_date()-3,public.current_business_date()-2) as credit \gset
select public.create_simple_account('Cuenta por cobrar',null,'José',null,
  'ACCOUNT_RECEIVABLE',70,public.current_business_date()-1) as account \gset
select public.create_simple_account('Cuenta pagada',null,'Otra',null,
  'ACCOUNT_PAYABLE',40,public.current_business_date()+1) as paid_account \gset
select public.pay_simple_account(:'paid_account',40,gen_random_uuid());
select id as first_installment from public.installments where credit_id=:'credit'
  order by installment_number limit 1 \gset
select public.pay_installment(:'first_installment',gen_random_uuid());

select is((public.get_obligations_list_snapshot('all','all','all','asc','',1,25)
  ->>'total_count')::integer,3,'agenda contains two open installments and one account');
select is((public.get_obligations_list_snapshot('credits','all','all','asc','',1,25)
  ->>'total_count')::integer,1,'credits counted by credit');
select is((public.get_obligations_list_snapshot('accounts','all','all','asc','',1,25)
  ->>'total_count')::integer,2,'accounts counted by account including paid');
select is((public.get_obligations_list_snapshot('all','overdue','all','asc','',1,25)
  ->>'filtered_count')::integer,1,'overdue account is counted');
select is((public.get_obligations_list_snapshot('all','all','INFLOW','asc','',1,25)
  ->>'filtered_count')::integer,1,'receivable agenda filter');
select is((public.get_obligations_list_snapshot('all','all','OUTFLOW','asc','',1,25)
  ->>'filtered_count')::integer,2,'credit installments remain separate movements');
select is((public.get_obligations_list_snapshot('accounts','paid','all','asc','',1,25)
  ->>'filtered_count')::integer,1,'paid account state');
select is((public.get_obligations_list_snapshot('accounts','overdue','all','asc','',1,25)
  ->>'filtered_count')::integer,1,'account overdue by date');
select is((public.get_obligations_list_snapshot('accounts','all','all','asc','jose',1,25)
  ->>'filtered_count')::integer,1,'accent-insensitive literal search');
select is((public.get_obligations_list_snapshot('accounts','all','all','asc','%',1,25)
  ->>'filtered_count')::integer,0,'percent is literal');
select is((public.get_obligations_list_snapshot('accounts','all','all','asc','_',1,25)
  ->>'filtered_count')::integer,0,'underscore is literal');
select is((public.get_obligations_list_snapshot('accounts','all','all','asc','  JOSÉ  ',1,25)
  ->>'filtered_count')::integer,1,'spaces, case and accents match JavaScript search');
select is((public.get_obligations_list_snapshot('accounts','all','all','asc','\\',1,25)
  ->>'filtered_count')::integer,0,'backslash is literal');
select is((public.get_obligations_list_snapshot('accounts','all','all','asc','cuenta',1,25)
  ->>'filtered_count')::integer,2,'title search includes paid accounts');
select is((public.get_obligations_list_snapshot('credits','all','all','asc','',1,25)
  ->'rows'->0->>'paid_count')::integer,1,'paid installment progress count');
select is((public.get_obligations_list_snapshot('credits','all','all','asc','',1,25)
  ->'rows'->0->>'pending_balance'),'80.00','card balance is exact');
select is((public.get_obligations_list_snapshot('credits','all','all','asc','',1,25)
  ->'rows'->0->'next_installment'->>'installment_number')::integer,2,'next open installment');
select is((public.get_obligations_list_snapshot('all','all','all','asc','',1,25)
  ->'summary'->>'payable'),'80.00','global payable amount excludes paid installment');
select is((public.get_obligations_list_snapshot('all','all','all','asc','',1,25)
  ->'summary'->>'receivable'),'70.00','global receivable amount');
select is((public.get_obligations_list_snapshot('all','all','all','asc','',1,25)
  ->'summary'->>'overdue_receivable'),'70.00','global overdue receivable');
select is((public.get_obligations_list_snapshot('all','all','all','asc','',1,25)
  ->'summary'->>'payable')::numeric,
  (select coalesce(sum((i->>'total_amount')::numeric),0)
    from jsonb_array_elements(public.get_obligations_snapshot()->'installments') i
    where i->>'state' in ('pending','overdue')
      and exists (select 1 from jsonb_array_elements(
        public.get_obligations_snapshot()->'credits') c
        where c->>'id'=i->>'credit_id' and c->>'state'='active'))
  + (select coalesce(sum((a->>'remaining_balance')::numeric),0)
    from jsonb_array_elements(public.get_obligations_snapshot()->'accounts') a
    where a->>'type'='ACCOUNT_PAYABLE' and a->>'state'<>'paid'
      and (a->>'remaining_balance')::numeric>0),
  'global payable agrees with old snapshot finance inputs');
select is(jsonb_array_length(public.get_obligations_list_snapshot(
  'all','all','all','asc','',1,2)->'rows'),2,'first page limited');
select is(jsonb_array_length(public.get_obligations_list_snapshot(
  'all','all','all','asc','',2,2)->'rows'),1,'last page');
select is(jsonb_array_length(public.get_obligations_list_snapshot(
  'all','all','all','asc','',3,2)->'rows'),0,'out-of-range page empty with counts');

reset role;
insert into public.credits(user_id,title,mode,known_installment_amount,
  installment_count,start_date,first_due_date,state,settled_at,settlement_total,
  interest_rate,rate_type,amortization_type)
values
  (:'owner','Cerrado','KNOWN',50,1,public.current_business_date()-10,
    public.current_business_date()-9,'completed',null,null,null,null,null),
  (:'owner','Liquidado','KNOWN',50,1,public.current_business_date()-10,
    public.current_business_date()-9,'liquidated',now(),50,null,null,null);
set local role authenticated;
select is((public.get_obligations_list_snapshot('credits','completed','all','asc','',1,25)
  ->>'filtered_count')::integer,1,'completed credit remains in credit cards');
select is((public.get_obligations_list_snapshot('credits','liquidated','all','asc','',1,25)
  ->>'filtered_count')::integer,1,'liquidated credit remains in credit cards');
select is((public.get_obligations_list_snapshot('all','all','all','asc','',1,25)
  ->>'total_count')::integer,3,'closed credits excluded from open agenda');
select is((public.get_obligations_list_snapshot('credits','all','all','asc','',1,25)
  ->>'total_count')::integer,3,'credit total includes closed credits');

select throws_ok($$select public.get_obligations_list_snapshot('bad','all','all','asc','',1,25)$$,
  '22012','division by zero','invalid view');
select throws_ok($$select public.get_obligations_list_snapshot('credits','all','INFLOW','asc','',1,25)$$,
  '22012','division by zero','incompatible filter');
select throws_ok($$select public.get_obligations_list_snapshot('all','all','all','asc','',null,25)$$,
  '22012','division by zero','null page');
select throws_ok($$select public.get_obligations_list_snapshot('all','all','all','asc','',1,null)$$,
  '22012','division by zero','null size');
select throws_ok($$select public.get_obligations_list_snapshot('all','all','all','asc','',1,101)$$,
  '22012','division by zero','excessive size');
select throws_ok($$select public.get_obligations_list_snapshot('all','all','all','asc','',85899347,25)$$,
  '22012','division by zero','unsafe offset');
select is(has_function_privilege('anon',
  'public.get_obligations_list_snapshot(text,text,text,text,text,integer,integer)','EXECUTE'),
  false,'anonymous execute denied');
select is(has_function_privilege('authenticated','public.get_obligations_snapshot()','EXECUTE'),
  true,'legacy snapshot remains callable');
select set_config('request.jwt.claims',json_build_object(
  'sub',:'other','session_id',:'other_sid','role','authenticated')::text,true);
select is((public.get_obligations_list_snapshot('all','all','all','asc','',1,25)
  ->>'total_count')::integer,0,'other user has no movements');
select is((public.get_obligations_list_snapshot('credits','all','all','asc','',1,25)
  ->>'total_count')::integer,0,'other user has no credits');
select * from finish();
rollback;

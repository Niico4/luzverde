begin;
select no_plan();
select gen_random_uuid() as owner, gen_random_uuid() as sid \gset
insert into auth.users(id,email,raw_user_meta_data)
values (:'owner', :'owner' || '@edit-revision.test',
  '{"legal":{"adult":true,"accepted":true,"authorized":true,"terms":"1","privacy":"1"}}');
insert into auth.sessions(id,user_id) values (:'sid', :'owner');
select set_config('request.jwt.claims', json_build_object(
  'sub', :'owner', 'session_id', :'sid', 'role', 'authenticated')::text, true);
set local role authenticated;
select public.create_income('Original',null,null,10,public.current_business_date()) as income \gset
select is((select edit_revision from public.incomes_decimal where id=:'income'),'1','initial revision is text');
select throws_ok(format('select public.update_income(%L,''Original'',null,null,10,public.current_business_date(),false,null,false)', :'income'),
  '42883',null,'legacy call cannot bypass revision');
select throws_ok(format('select public.update_income(%L,''Original'',null,null,10,public.current_business_date(),false,null,null::text)', :'income'),
  'P0001','INVALID_INCOME_DATA','revision is required');
select public.update_income(:'income',' Original ',null,null,10,public.current_business_date(),false,null,'1');
select is((select edit_revision from public.incomes_decimal where id=:'income'),'1','normalized no-op keeps revision');
select public.update_income(:'income','Changed',null,null,20,public.current_business_date(),false,null,'1');
select is((select edit_revision from public.incomes_decimal where id=:'income'),'2','multiple changed fields advance once');
select public.update_income(:'income','Original',null,null,10,public.current_business_date(),false,null,'2');
select is((select edit_revision from public.incomes_decimal where id=:'income'),'3','reverting values still advances revision');
select throws_ok(format('select public.update_income(%L,''Stale'',null,null,10,public.current_business_date(),false,null,''1'')', :'income'),
  'P0001','INCOME_EDIT_CONFLICT','ABA changes cannot be overwritten');
select public.receive_income(:'income','10.00',gen_random_uuid());
select is((select edit_revision from public.incomes_decimal where id=:'income'),'4','receiving advances revision once');
select throws_ok(format('select public.update_income(%L,''Stale'',null,null,10,public.current_business_date(),false,null,''3'',true)', :'income'),
  'P0001','INCOME_EDIT_CONFLICT','even confirmation cannot bypass a stale revision');
select throws_ok(format('select public.update_income(%L,''Current'',null,null,10,public.current_business_date(),false,null,''4'')', :'income'),
  'P0001','RECEIVED_INCOME_REQUIRES_CONFIRMATION','current received row still requires confirmation');
select public.update_income(:'income','Current',null,null,20,public.current_business_date()+1,false,null,'4',true);
select is((select received_business_date from public.incomes where id=:'income'),
  public.current_business_date(),'confirmed edit retains effective receipt date');
select public.delete_income(:'income','5',true);
select throws_ok(format('select public.update_income(%L,''Missing'',null,null,10,public.current_business_date(),false,null,''5'')', :'income'),
  'P0001','INCOME_NOT_FOUND','deleted row is not found');

select public.create_income('Serie',null,null,10,public.current_business_date()-7,true,'WEEKLY') as root \gset
select public.refresh_my_financial_state();
select is((select edit_revision from public.incomes_decimal where id=:'root'),'1','cursor updates do not invalidate an edit');
select public.update_income(:'root','Serie editada',null,null,20,public.current_business_date()-7,true,'WEEKLY','1');
select ok((select bool_and(amount=10 and edit_revision=1) from public.incomes where parent_recurring_id=:'root'),
  'editing a root leaves materialized children unchanged');
select public.end_income_recurrence(:'root');
select is((select edit_revision from public.incomes_decimal where id=:'root'),'3','closing a series invalidates an open edit');
select throws_ok(format('select public.update_income(%L,''Open'',null,null,10,public.current_business_date(),true,''WEEKLY'',''2'')', :'root'),
  'P0001','INCOME_EDIT_CONFLICT','stale active terms cannot overwrite a closed root');
select * from finish();
rollback;

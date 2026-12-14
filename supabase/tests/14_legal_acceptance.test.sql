begin;
select no_plan();
select gen_random_uuid() as uid, gen_random_uuid() as sid \gset
select throws_ok($$insert into auth.users(id,email) values(gen_random_uuid(),'missing@legal.test')$$,'P0001','LEGAL_ACCEPTANCE_REQUIRED','account without declarations is rolled back');
select throws_ok($$insert into auth.users(id,email,raw_app_meta_data,raw_user_meta_data) values(gen_random_uuid(),'google@legal.test','{"provider":"google"}','{"sub":"12345"}')$$,'P0001','GOOGLE_REGISTRATION_REQUIRED','native Google login cannot onboard an unknown subject');
select public.prepare_google_registration('12345','1');
insert into auth.users(id,email,raw_app_meta_data,raw_user_meta_data) values(:'uid','google@legal.test','{"provider":"google"}','{"sub":"12345"}');
select is((select source from luzverde_private.legal_acceptances where user_id=:'uid'),'google','bound Google admission recorded');
select is_empty($$select from luzverde_private.google_registrations where subject='12345'$$,'single use admission');
-- Model an account created before this migration (no backfill).
delete from luzverde_private.legal_acceptances where user_id=:'uid';
insert into auth.sessions(id,user_id) values(:'sid',:'uid');
select set_config('request.jwt.claims',json_build_object('role','authenticated','session_id',:'sid','sub',:'uid')::text,true);
set local role authenticated;
select ok(not public.has_current_acceptance(),'legacy session still needs authorization');
select is_empty('select from public.users','RLS denies direct reads');
select throws_ok('select public.require_user_id()', 'PT403','LEGAL_ACCEPTANCE_REQUIRED','RPC denies pending user');
select throws_ok($$select public.accept_current_documents('1','0',true,true,true)$$,'P0001','LEGAL_ACCEPTANCE_REQUIRED','stale policy fails');
select throws_ok($$select public.accept_current_documents('1','1',false,true,true)$$,'P0001','LEGAL_ACCEPTANCE_REQUIRED','adult declaration required');
select public.accept_current_documents('1','1',true,true,true);
select public.accept_current_documents('1','1',true,true,true);
select ok(public.has_current_acceptance(),'accepted session can use product');
reset role;
select is((select count(*) from luzverde_private.legal_acceptances where user_id=:'uid'),1::bigint,'repeated consent preserves one receipt');
delete from auth.sessions where id=:'sid';
set local role authenticated;
select throws_ok($$select public.accept_current_documents('1','1',true,true,true)$$,'PT401','SESSION_INVALID','revoked session cannot authorize');
select * from finish(); rollback;

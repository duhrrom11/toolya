-- Run after bootstrap and migration; disposable database only.
\set ON_ERROR_STOP on
begin;
create schema fixture; grant usage on schema fixture to anon,authenticated;
create function fixture.expect(label text,q text,want text) returns void language plpgsql as $$ declare got text; begin
 begin execute q into got; exception when others then got:=sqlstate; end;
 if got is distinct from want then raise exception '%: expected %, got %',label,want,got; end if; end $$;
create function fixture.totals() returns text language sql stable as $$ select coalesce(string_agg(right(list_id::text,1)||':'||like_count,' '),'-') from public.wishlist_collection_like_counts(array(select ('b0000000-0000-4000-8000-00000000000'||i)::uuid from generate_series(1,3) i)) $$;
set local role anon;
select fixture.expect('guest cannot read likes','select count(*)::text from public.wishlist_collection_likes','42501');
select fixture.expect('guest cannot call totals','select fixture.totals()','42501');
reset role; select set_config('request.jwt.claim.sub','a0000000-0000-4000-8000-000000000004',true); set local role authenticated;
select fixture.expect('stranger sees nobody','select count(*)::text from public.wishlist_collection_likes','0');
select fixture.expect('stranger sees totals of public lists only','select fixture.totals()','1:2');
select fixture.expect('like','with x as (insert into public.wishlist_collection_likes(list_id,user_id) values(''b0000000-0000-4000-8000-000000000001'',auth.uid()) returning 1) select count(*)::text from x','1');
select fixture.expect('totals follow','select fixture.totals()','1:3');
select fixture.expect('cannot like for others','with x as (insert into public.wishlist_collection_likes(list_id,user_id) values(''b0000000-0000-4000-8000-000000000001'',''a0000000-0000-4000-8000-000000000005'') returning 1) select count(*)::text from x','42501');
select fixture.expect('cannot like a private list','with x as (insert into public.wishlist_collection_likes(list_id,user_id) values(''b0000000-0000-4000-8000-000000000002'',auth.uid()) returning 1) select count(*)::text from x','42501');
select fixture.expect('unlike touches own row only','with x as (delete from public.wishlist_collection_likes returning 1) select count(*)::text from x','1');
select fixture.expect('oversized request returns nothing','select count(*)::text from public.wishlist_collection_like_counts(array(select ''b0000000-0000-4000-8000-000000000001''::uuid from generate_series(1,1001)))','0');
reset role; select set_config('request.jwt.claim.sub','a0000000-0000-4000-8000-000000000002',true); set local role authenticated;
select fixture.expect('own likes stay visible','select count(*)::text from public.wishlist_collection_likes','3');
reset role; select set_config('request.jwt.claim.sub','a0000000-0000-4000-8000-000000000001',true); set local role authenticated;
select fixture.expect('list owner sees who likes the public list','select string_agg(right(user_id::text,1),'','' order by user_id) from public.wishlist_collection_likes','2,3');
rollback;
\echo wishlist like privacy: ok

-- Run after bootstrap and migration; disposable database only.
\set ON_ERROR_STOP on
begin;
create schema fixture; grant usage on schema fixture to anon,authenticated;
create function fixture.expect(label text,q text,want text) returns void language plpgsql as $$ declare got text; begin
 begin execute q into got; exception when others then got:=sqlstate; end;
 if got is distinct from want then raise exception '%: expected %, got %',label,want,got; end if; end $$;
set local role anon;
select fixture.expect('guest cannot read relations','select count(*) from public.wishlist_follows','42501');
select fixture.expect('guest reads totals',$q$select string_agg(right(profile_id::text,1)||':'||followers||'/'||following,' ' order by profile_id) from public.wishlist_follow_counts(array['a0000000-0000-4000-8000-000000000002','a0000000-0000-4000-8000-000000000003','a0000000-0000-4000-8000-000000000009']::uuid[])$q$,'2:2/0 3:0/2');
select fixture.expect('oversized request returns nothing',$q$select count(*)::text from public.wishlist_follow_counts(array(select 'a0000000-0000-4000-8000-000000000002'::uuid from generate_series(1,101)))$q$,'0');
select fixture.expect('missing list returns nothing','select count(*)::text from public.wishlist_follow_counts(null)','0');
reset role;
select set_config('request.jwt.claim.sub','a0000000-0000-4000-8000-000000000001',true);
set local role authenticated;
select fixture.expect('own relation only','select count(*)::text from public.wishlist_follows','1');
select fixture.expect('foreign follower hidden',$q$select count(*)::text from public.wishlist_follows where follower_id='a0000000-0000-4000-8000-000000000003'$q$,'0');
select fixture.expect('follow','with x as (insert into public.wishlist_follows(follower_id,followed_id) values(''a0000000-0000-4000-8000-000000000001'',''a0000000-0000-4000-8000-000000000004'') returning 1) select count(*)::text from x','1');
select fixture.expect('cannot follow for others','with x as (insert into public.wishlist_follows(follower_id,followed_id) values(''a0000000-0000-4000-8000-000000000002'',''a0000000-0000-4000-8000-000000000004'') returning 1) select count(*)::text from x','42501');
select fixture.expect('unfollow returns own row','with x as (delete from public.wishlist_follows where follower_id=auth.uid() returning follower_id) select count(*)::text from x','2');
select fixture.expect('cannot remove foreign relation','with x as (delete from public.wishlist_follows returning 1) select count(*)::text from x','0');
reset role;
select set_config('request.jwt.claim.sub','a0000000-0000-4000-8000-000000000004',true);
set local role authenticated;
select fixture.expect('followed account sees its follower','select string_agg(right(follower_id::text,1),'','') from public.wishlist_follows','3');
reset role;
do $$ begin
 if has_table_privilege('anon','public.wishlist_follows','SELECT') then raise exception 'anon still reads'; end if;
 if has_function_privilege('service_role','public.wishlist_follow_counts(uuid[])','EXECUTE') then raise exception 'unexpected grant'; end if;
end $$;
rollback;
\echo wishlist follow privacy: ok

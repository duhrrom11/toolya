-- Run after bootstrap and migration; disposable database only.
\set ON_ERROR_STOP on
begin;
create schema fixture;
create function fixture.denied(q text) returns void language plpgsql as $$ begin
 begin execute q; exception when insufficient_privilege then return; end;
 raise exception 'Not denied: %',q; end $$;
do $$ declare r text; c text; t text; begin
 foreach r in array array['anon','authenticated'] loop
  foreach c in array array['first_name','last_name','country'] loop
   if has_column_privilege(r,'public.wishlist_profiles',c,'SELECT') then raise exception '% can read %',r,c; end if;
  end loop;
  foreach c in array array['user_id','handle','display_name','bio','avatar_url'] loop
   if not has_column_privilege(r,'public.wishlist_profiles',c,'SELECT') then raise exception '% lost %',r,c; end if;
  end loop;
  if has_function_privilege(r,'public.search_public_amazon_wishlists(text,integer,integer)','EXECUTE') then raise exception 'legacy search open'; end if;
  foreach t in array array['dashboard_preferences','dashboard_reminders','dashboard_shopping_items','dashboard_tasks','wishlist_amazon_publications','wishlist_amazon_publication_products'] loop
   if has_table_privilege(r,'public.'||t,'TRUNCATE,TRIGGER,REFERENCES') then raise exception '% too much on %',r,t; end if;
   if r='anon' and has_table_privilege(r,'public.'||t,'SELECT,INSERT,UPDATE,DELETE') then raise exception 'anon on %',t; end if;
  end loop;
 end loop;
 foreach t in array array['dashboard_preferences','dashboard_reminders','dashboard_shopping_items','dashboard_tasks'] loop
  foreach c in array array['SELECT','INSERT','UPDATE','DELETE'] loop
   if not has_table_privilege('authenticated','public.'||t,c) then raise exception 'dashboard lost % on %',c,t; end if;
  end loop;
 end loop;
end $$;
grant usage on schema fixture to anon,authenticated;
set local role anon;
do $$ begin if (select count(*) from (select user_id,handle,display_name,bio,avatar_url from public.wishlist_profiles) x)<>2 then raise exception 'public profile broken'; end if; end $$;
select fixture.denied('select first_name from public.wishlist_profiles');
select fixture.denied('select * from public.wishlist_profiles');
reset role;
select set_config('request.jwt.claim.sub','aa000000-0000-4000-8000-000000000001',true);
set local role authenticated;
-- The exact client upsert (handle, display_name, bio, avatar_url; conflict on user_id) keeps working.
insert into public.wishlist_profiles(user_id,handle,display_name,bio,avatar_url) values('aa000000-0000-4000-8000-000000000001','fixture_a','Neu','b',null)
on conflict(user_id) do update set user_id=excluded.user_id,handle=excluded.handle,display_name=excluded.display_name,bio=excluded.bio,avatar_url=excluded.avatar_url;
do $$ begin if (select display_name from public.wishlist_profiles where handle='fixture_a')<>'Neu' then raise exception 'save broken'; end if; end $$;
select fixture.denied('select last_name from public.wishlist_profiles');
do $$ declare n int; begin update public.wishlist_profiles set bio='x' where handle='fixture_b'; get diagnostics n=row_count; if n<>0 then raise exception 'foreign profile changed'; end if; end $$;
reset role;
do $$ begin if (select first_name||last_name||country from public.wishlist_profiles where handle='fixture_a')<>'VorNachLand' then raise exception 'stored data changed'; end if; end $$;
rollback;
\echo wishlist profile column privacy: ok

-- Disposable database only. Applied after previous ACL and REST tests.
\set ON_ERROR_STOP on
begin;
do $$
begin
 if exists(select 1 from public.wishlist_directory_profiles where managed_by_finder and owner_id is not null or not managed_by_finder and owner_id is null) then
  raise exception 'Owner separation failed';
 end if;
 if has_function_privilege('authenticated','public.wishlist_admin_delete_entry(uuid,uuid,uuid)','execute')
 or has_function_privilege('anon','public.wishlist_admin_delete_entry(uuid,uuid,uuid)','execute')
 or has_function_privilege('authenticated','public.publish_discovered_wishlists(uuid[])','execute')
 or not has_function_privilege('service_role','public.wishlist_admin_delete_entry(uuid,uuid,uuid)','execute') then
  raise exception 'Admin RPC permissions invalid';
 end if;
end $$;
-- Use the existing synthetic candidate shape and unique fixture key.
insert into public.wishlist_discovery_candidates(list_key,name,type,wishlist_url,source_url,country)
values ('OWNERSEPARATIONFIXTURE','Owner Separation Fixture','unknown','https://amazon.de/hz/wishlist/ls/OWNERSEPARATIONFIXTURE?tag=duhrrom-21','https://example.invalid/owner-separation','DE');
set local role service_role;
select public.publish_discovered_wishlists(array(select id from public.wishlist_discovery_candidates where list_key='OWNERSEPARATIONFIXTURE'));
reset role;
do $$
declare p uuid; l uuid; personal uuid;
begin
 select id into strict p from public.wishlist_directory_profiles where display_name='Owner Separation Fixture' and managed_by_finder and owner_id is null;
 select id into strict l from public.wishlist_directory_lists where profile_id=p and name='Owner Separation Fixture';
 if p<>l then raise exception 'Imported IDs no longer align'; end if;
 if not exists(select 1 from public.wishlist_directory where user_id=p) then raise exception 'Public entry missing'; end if;
 if exists(select 1 from public.wishlist_directory_profiles where id=p and owner_id='53d185ba-d248-4e8e-899e-836e4090e87f') then raise exception 'Admin owns imported profile'; end if;
 select id into personal from public.wishlist_directory_profiles where not managed_by_finder limit 1;
 if personal is not null then
  begin
   perform public.wishlist_admin_delete_entry('53d185ba-d248-4e8e-899e-836e4090e87f',personal,null);
   raise exception 'Unexpected deletion of personal profile';
  exception when raise_exception then
   if sqlerrm<>'Profil nicht verwaltbar' then raise; end if;
  end;
 end if;
 begin
  perform public.wishlist_admin_delete_entry('a1111111-1111-4111-8111-111111111111',p,l);
  raise exception 'Unexpected wrong actor deletion';
 exception when raise_exception then
  if sqlerrm<>'Nicht berechtigt' then raise; end if;
 end;
 perform public.wishlist_admin_delete_entry('53d185ba-d248-4e8e-899e-836e4090e87f',p,l);
 if exists(select 1 from public.wishlist_directory_profiles where id=p) or exists(select 1 from public.wishlist_directory_lists where id=l) or exists(select 1 from public.wishlist_directory where user_id=p) then raise exception 'Deletion incomplete'; end if;
 if not exists(select 1 from public.wishlist_imported_entries where list_key='OWNERSEPARATIONFIXTURE' and migrated_to_directory) then raise exception 'Deduplication marker lost'; end if;
 if not exists(select 1 from public.wishlist_admin_audit where entity_id=l and action='list_delete') then raise exception 'Audit missing'; end if;
 update public.wishlist_discovery_candidates set status='new' where list_key='OWNERSEPARATIONFIXTURE';
 perform public.publish_discovered_wishlists(array(select id from public.wishlist_discovery_candidates where list_key='OWNERSEPARATIONFIXTURE'));
 if exists(select 1 from public.wishlist_directory_profiles where display_name='Owner Separation Fixture') then raise exception 'Deleted entry republished'; end if;
end $$;
rollback;
\echo WISHLIST_OWNER_SEPARATION_PASS

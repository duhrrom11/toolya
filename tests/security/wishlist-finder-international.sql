\set ON_ERROR_STOP on
begin;
do $$ begin
 if has_table_privilege('anon','public.wishlist_finder_source_memory','SELECT') or has_table_privilege('authenticated','public.wishlist_finder_source_memory','INSERT') then raise exception 'Source memory leaked';end if;
 if not has_table_privilege('service_role','public.wishlist_finder_source_memory','UPDATE') then raise exception 'Finder cannot store source memory';end if;
 if exists(select 1 from pg_trigger where tgname='wishlist_profiles_touch' and tgenabled<>'O') then raise exception 'Timestamp trigger left disabled';end if;
 if exists(select 1 from public.wishlist_directory_profiles where managed_by_finder and owner_id is null and country in ('Canada','Italy','Deutschland ')) then raise exception 'Spelling not unified';end if;
 if not exists(select 1 from pg_constraint where conname='wishlist_directory_lists_url_check' and pg_get_constraintdef(oid) like '%com[.]br%') then raise exception 'Marketplaces missing';end if;
end $$;
-- Disposable fixture: publishing and withdrawing still work for a further marketplace.
insert into public.wishlist_discovery_candidates(id,list_key,name,type,wishlist_url,source_url,country)
 values('c8300000-0000-4000-8000-000000000001','INTLFIXTURE1','Fixture Brasil','organization','https://www.amazon.com.br/hz/wishlist/ls/INTLFIXTURE1?tag=duhrrom-21','https://example.org/','Brasilien');
set local role service_role;
do $$ begin
 if (public.publish_discovered_wishlists(array['c8300000-0000-4000-8000-000000000001'::uuid])->>'published')<>'1' then raise exception 'Marketplace not publishable';end if;
 perform public.wishlist_admin_withdraw('53d185ba-d248-4e8e-899e-836e4090e87f','c8300000-0000-4000-8000-000000000001');
end $$;
reset role;
rollback;
\echo WISHLIST_FINDER_INTERNATIONAL_PASS

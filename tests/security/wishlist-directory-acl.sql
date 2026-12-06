-- Run ONLY against the disposable PostgreSQL fixture after the real draft migration.
\set ON_ERROR_STOP on
begin;
-- Fixture accounts A/B already exist. Public, link-only, private and archived data are deliberately distinct.
insert into public.wishlist_directory_profiles(id,owner_id,kind,display_name,country,first_name,last_name,visibility,managed_by_finder)
values
 ('b1000000-0000-4000-8000-000000000001','a2222222-2222-4222-8222-222222222222','person','Public Fixture','DE','Public','Fixture','directory',false),
 ('b1000000-0000-4000-8000-000000000002','a2222222-2222-4222-8222-222222222222','organization','Link Fixture','DE','','','link',true),
 ('b1000000-0000-4000-8000-000000000003','a2222222-2222-4222-8222-222222222222','organization','Private Fixture','DE','','','private',true);
insert into public.wishlist_directory_lists(id,profile_id,name,url,visibility)
values
 ('b2000000-0000-4000-8000-000000000001','b1000000-0000-4000-8000-000000000001','Public fixture list','https://amazon.de/hz/wishlist/ls/ACLFIXTURE1?tag=duhrrom-21','directory'),
 ('b2000000-0000-4000-8000-000000000002','b1000000-0000-4000-8000-000000000001','Link fixture list','https://amazon.de/hz/wishlist/ls/ACLFIXTURE2?tag=duhrrom-21','link'),
 ('b2000000-0000-4000-8000-000000000003','b1000000-0000-4000-8000-000000000001','Private fixture list','https://amazon.de/hz/wishlist/ls/ACLFIXTURE3?tag=duhrrom-21','private'),
 ('b2000000-0000-4000-8000-000000000004','b1000000-0000-4000-8000-000000000002','Link profile list','https://amazon.de/hz/wishlist/ls/ACLFIXTURE4?tag=duhrrom-21','directory'),
 ('b2000000-0000-4000-8000-000000000005','b1000000-0000-4000-8000-000000000003','Private profile list','https://amazon.de/hz/wishlist/ls/ACLFIXTURE5?tag=duhrrom-21','directory');
insert into public.wishlist_imported_entries(id,list_key,display_name,wishlist_url,migrated_to_directory)
values
 ('b1000000-0000-4000-8000-000000000003','ACLARCHIVE','Archived fixture','https://amazon.de/hz/wishlist/ls/ACLARCHIVE?tag=duhrrom-21',true),
 ('b3000000-0000-4000-8000-000000000001','ACLIMPORT','Imported fixture','https://amazon.de/hz/wishlist/ls/ACLIMPORT?tag=duhrrom-21',false);
insert into public.wishlist_imported_entries(id,list_key,display_name,wishlist_url,source_url,migrated_to_directory)
 values ('b1000000-0000-4000-8000-000000000001','ACLPUBLICPROVENANCE','Public provenance','https://amazon.de/hz/wishlist/ls/ACLPUBLICPROVENANCE?tag=duhrrom-21','https://example.invalid/provenance',true);
-- Compare the complete result set to the captured pre-migration view, not a second hand-written projection.
do $baseline$
begin
 if exists ((select * from public.wishlist_directory except all select * from pg_temp.legacy_directory_baseline)
  union all (select * from pg_temp.legacy_directory_baseline except all select * from public.wishlist_directory)) then
   raise exception 'Public projection differs from previous view';
 end if;
 if (select original_oid from pg_temp.directory_view_contract) is distinct from 'public.wishlist_directory'::regclass::oid then
   raise exception 'View identity/dependencies not preserved';
 end if;
 if exists(select 1 from pg_roles where rolname=current_user and rolsuper) then
   raise exception 'Migration fixture must not run as a superuser';
 end if;
 if not exists(select 1 from toolya_private.wishlist_health_directory where user_id='b1000000-0000-4000-8000-000000000002')
 or exists(select 1 from toolya_private.wishlist_health_directory where user_id='b1000000-0000-4000-8000-000000000003') then
   raise exception 'Internal health visibility regressed';
 end if;
end $baseline$;

do $test$
declare r text; p text;
begin
 foreach r in array array['anon','authenticated'] loop
  if not has_table_privilege(r,'public.wishlist_directory','SELECT') then raise exception '% directory SELECT missing',r; end if;
  foreach p in array array['INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER','MAINTAIN'] loop
   if has_table_privilege(r,'public.wishlist_directory',p) then raise exception '% unexpected directory privilege %',r,p; end if;
  end loop;
  if has_any_column_privilege(r,'public.wishlist_directory','INSERT,UPDATE,REFERENCES') then raise exception '% unexpected column grants',r; end if;
  if has_function_privilege(r,'public.publish_discovered_wishlists(uuid[])','EXECUTE')
    or has_function_privilege(r,'public.wishlist_admin_merge(uuid,uuid,uuid)','EXECUTE')
    or has_function_privilege(r,'public.wishlist_admin_withdraw(uuid,uuid)','EXECUTE')
    or has_table_privilege(r,'public.wishlist_discovery_candidates','SELECT')
    or has_table_privilege(r,'public.wishlist_admin_audit','SELECT') then raise exception '% admin API exposed',r; end if;
 end loop;
 if not exists(select 1 from pg_class where oid='public.wishlist_directory'::regclass
   and reloptions @> array['security_barrier=true','security_invoker=true']) then raise exception 'View contract changed'; end if;
 if not exists(select 1 from pg_proc p join pg_roles r on r.oid=p.proowner
   where p.oid='toolya_directory_internal.published_directory()'::regprocedure
    and p.prosecdef and r.rolname='toolya_directory_reader' and not r.rolsuper and not r.rolbypassrls
    and not r.rolcanlogin and not r.rolcreaterole and not r.rolcreatedb and not r.rolreplication
    and p.proconfig @> array['row_security=on']) then raise exception 'Projection role or function unsafe'; end if;
 if exists(select 1 from pg_class where oid in ('public.wishlist_directory_profiles'::regclass,'public.wishlist_directory_lists'::regclass,'public.wishlist_imported_entries'::regclass)
    and (not relrowsecurity or relowner=(select oid from pg_roles where rolname='toolya_directory_reader'))) then raise exception 'Projection bypasses RLS'; end if;
 foreach r in array array['anon','authenticated','service_role'] loop
  if pg_has_role(r,'toolya_directory_reader','MEMBER') or has_schema_privilege(r,'toolya_directory_internal','USAGE') or has_schema_privilege(r,'toolya_directory_internal','CREATE') then raise exception '% can reach internal role/schema',r; end if;
 end loop;
 if exists(select 1 from pg_auth_members where member=(select oid from pg_roles where rolname='toolya_directory_reader')) then raise exception 'Reader inherits another role'; end if;
 foreach p in array array['wishlist_directory_profiles','wishlist_directory_lists','wishlist_imported_entries'] loop
  if has_any_column_privilege('toolya_directory_reader','public.'||p,'INSERT,UPDATE,REFERENCES')
    or has_table_privilege('toolya_directory_reader','public.'||p,'INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER,MAINTAIN')
    then raise exception 'Projection role can mutate %',p; end if;
 end loop;
 if has_schema_privilege('toolya_directory_reader','toolya_directory_internal','CREATE')
    or has_column_privilege('toolya_directory_reader','public.wishlist_directory_profiles','owner_id','SELECT')
    or has_any_column_privilege('toolya_directory_reader','public.wishlist_directory_profiles','INSERT,UPDATE,REFERENCES')
    or has_any_column_privilege('toolya_directory_reader','public.wishlist_directory_lists','INSERT,UPDATE,REFERENCES')
    or has_table_privilege('toolya_directory_reader','public.wishlist_imported_entries','DELETE,TRUNCATE,MAINTAIN') then raise exception 'Projection role overprivileged'; end if;
 if not has_table_privilege('service_role','public.wishlist_directory','SELECT')
    or not has_table_privilege('service_role','public.wishlist_imported_entries','SELECT')
    or not has_function_privilege('service_role','public.publish_discovered_wishlists(uuid[])','EXECUTE') then raise exception 'Service access regressed'; end if;
end $test$;
-- Exercise the internal role directly: policies, not just query predicates, exclude hidden rows.
set local role toolya_directory_reader;
do $$ begin
 if exists(select id from public.wishlist_directory_profiles where id in ('b1000000-0000-4000-8000-000000000002','b1000000-0000-4000-8000-000000000003')) then raise exception 'Projection role can read hidden profiles'; end if;
 if exists(select id from public.wishlist_directory_lists where id in ('b2000000-0000-4000-8000-000000000002','b2000000-0000-4000-8000-000000000003','b2000000-0000-4000-8000-000000000004','b2000000-0000-4000-8000-000000000005')) then raise exception 'Projection role can read hidden lists'; end if;
 if exists(select id from public.wishlist_imported_entries where id='b1000000-0000-4000-8000-000000000003') then raise exception 'Projection role can read hidden archive'; end if;
end $$;
reset role;
-- The same checks execute under actual roles, not just privileged catalog inspection.
create function pg_temp.assert_public_directory() returns void language plpgsql security invoker as $$
declare public_profile jsonb;
begin
 if not exists(select 1 from public.wishlist_directory where user_id='b1000000-0000-4000-8000-000000000001')
    or not exists(select 1 from public.wishlist_directory where user_id='b3000000-0000-4000-8000-000000000001') then raise exception 'Public/imported projection missing'; end if;
 if exists(select 1 from public.wishlist_directory where user_id in ('b1000000-0000-4000-8000-000000000002','b1000000-0000-4000-8000-000000000003')) then raise exception 'Hidden profile or archived import visible'; end if;
 if (select count(*) from public.wishlist_directory where user_id='b1000000-0000-4000-8000-000000000001' and jsonb_array_length(lists)=1 and lists->0->>'id'='b2000000-0000-4000-8000-000000000001')<>1 then raise exception 'Public projection leaked hidden list'; end if;
 if exists(select 1 from public.search_wishlist_directory('Private Fixture') where user_id='b1000000-0000-4000-8000-000000000003')
    or exists(select 1 from public.search_wishlist_directory('Link Fixture') where user_id='b1000000-0000-4000-8000-000000000002') then raise exception 'Hidden search result'; end if;
 if not exists(select 1 from public.search_wishlist_directory('Public Fixture') where user_id='b1000000-0000-4000-8000-000000000001') then raise exception 'Public search missing'; end if;
 public_profile:=public.get_wishlist_public_profile('b1000000-0000-4000-8000-000000000001');
 if public_profile is null or public_profile ? 'owner_id' then raise exception 'Public RPC contract changed'; end if;
 if public_profile->>'source_url' is distinct from 'https://example.invalid/provenance' then raise exception 'Public provenance lost'; end if;
 if public.get_wishlist_public_profile('b1000000-0000-4000-8000-000000000002')->>'display_name' is distinct from 'Link Fixture' then raise exception 'Explicit link access missing'; end if;
 if public.get_wishlist_public_profile('b1000000-0000-4000-8000-000000000003') is not null then raise exception 'Private profile RPC leaked'; end if;
 if public.get_wishlist_public_list('b2000000-0000-4000-8000-000000000002')->'list'->>'name' is distinct from 'Link fixture list' then raise exception 'Explicit list link missing'; end if;
 if public.get_wishlist_public_list('b2000000-0000-4000-8000-000000000003')->'list' is distinct from 'null'::jsonb then raise exception 'Private list RPC leaked'; end if;
 if public.get_wishlist_public_list('b2000000-0000-4000-8000-000000000005') is not null then raise exception 'Private parent leaked list'; end if;
 if exists(select 1 from public.wishlist_imported_entries where migrated_to_directory) then raise exception 'Archived raw import accessible'; end if;
 if not exists(select 1 from public.wishlist_imported_entries where list_key='ACLIMPORT') then raise exception 'Unmigrated public import missing'; end if;
end $$;
grant execute on function pg_temp.assert_public_directory() to anon,authenticated;
-- temp schema function is callable in the same session; all checks run invoker.
set local role anon;
select set_config('request.jwt.claim.sub','',true);
select pg_temp.assert_public_directory();
do $$ begin
 begin
  perform * from toolya_directory_internal.published_directory();
  raise exception 'Anonymous direct internal call allowed';
 exception when insufficient_privilege then null; end;
 if has_table_privilege('public.wishlist_directory_profiles','SELECT') or has_table_privilege('public.wishlist_directory_lists','SELECT') then raise exception 'Anonymous raw tables exposed'; end if;
end $$;
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub','a1111111-1111-4111-8111-111111111111',true);
select pg_temp.assert_public_directory();
do $$ declare n integer; begin
 begin
  perform * from toolya_directory_internal.published_directory();
  raise exception 'Authenticated direct internal call allowed';
 exception when insufficient_privilege then null; end;
 if exists(select 1 from public.wishlist_directory_profiles where owner_id='a2222222-2222-4222-8222-222222222222')
 or exists(select 1 from public.wishlist_directory_lists where profile_id='b1000000-0000-4000-8000-000000000003') then raise exception 'Cross-account raw read'; end if;
 update public.wishlist_directory_lists set visibility='directory' where id='b2000000-0000-4000-8000-000000000003';
 get diagnostics n=row_count;
 if n<>0 then raise exception 'Cross-account mutation'; end if;
 begin
  insert into public.wishlist_directory_lists(profile_id,name,url) values('b1000000-0000-4000-8000-000000000003','Forbidden','https://amazon.de/hz/wishlist/ls/ACLWRONG?tag=duhrrom-21');
  raise exception 'Cross-account insert allowed';
 exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','a2222222-2222-4222-8222-222222222222',true);
select pg_temp.assert_public_directory();
do $$ begin
 if not exists(select 1 from public.wishlist_directory_profiles where id='b1000000-0000-4000-8000-000000000003') then raise exception 'Owner read regressed'; end if;
 update public.wishlist_directory_lists set name='Owner edit' where id='b2000000-0000-4000-8000-000000000003';
 if not found then raise exception 'Owner update regressed'; end if;
end $$;
select set_config('request.jwt.claims','{"is_anonymous":true}',true);
select pg_temp.assert_public_directory();
do $$ begin
 if exists(select 1 from public.wishlist_directory_profiles where owner_id='a2222222-2222-4222-8222-222222222222') then raise exception 'Anonymous sign-in owner policy bypass'; end if;
end $$;
reset role;
-- Owner withdrawal must take effect immediately without a cache/backfill or refresh job.
set local role authenticated;
select set_config('request.jwt.claims','{}',true);
select set_config('request.jwt.claim.sub','a2222222-2222-4222-8222-222222222222',true);
update public.wishlist_directory_profiles set visibility='private' where id='b1000000-0000-4000-8000-000000000001';
reset role;
set local role anon;
do $$ begin
 if exists(select 1 from public.wishlist_directory where user_id='b1000000-0000-4000-8000-000000000001')
 or exists(select 1 from public.search_wishlist_directory('Public Fixture') where user_id='b1000000-0000-4000-8000-000000000001')
 or public.get_wishlist_public_profile('b1000000-0000-4000-8000-000000000001') is not null
 or public.get_wishlist_public_list('b2000000-0000-4000-8000-000000000001') is not null then raise exception 'Withdrawal not immediate'; end if;
end $$;
reset role;
set local role service_role;
do $$ begin
 if not exists(select 1 from public.wishlist_directory where user_id='b3000000-0000-4000-8000-000000000001') then raise exception 'Service directory access regressed'; end if;
 if not exists(select 1 from public.wishlist_imported_entries where list_key='ACLARCHIVE') then raise exception 'Service provenance access regressed'; end if;
end $$;
reset role;
rollback;
\echo WISHLIST_DIRECTORY_ACL_AUTHORIZATION_PASS
\echo WISHLIST_DIRECTORY_INVOKER_RLS_PASS

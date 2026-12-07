\set ON_ERROR_STOP on
begin;
do $$ begin
 if has_table_privilege('anon','public.wishlist_finder_snapshots','SELECT')
 or has_any_column_privilege('authenticated','public.wishlist_finder_snapshots','SELECT,INSERT,UPDATE')
 or has_schema_privilege('anon','toolya_directory_internal','USAGE')
 or has_schema_privilege('toolya_directory_reader','toolya_directory_internal','CREATE')
 or not has_table_privilege('service_role','public.wishlist_finder_snapshots','INSERT')
 or not has_function_privilege('anon','public.wishlist_directory_snapshot(uuid)','EXECUTE') then
  raise exception 'Snapshot access boundary incorrect';
 end if;
 if not exists(select 1 from pg_class where oid='public.wishlist_finder_snapshots'::regclass and relrowsecurity) then raise exception 'Snapshot RLS missing';end if;
end $$;
insert into public.wishlist_discovery_candidates(id,list_key,name,type,wishlist_url,source_url,country,logo_url,finder_review)
values
 ('c8100000-0000-4000-8000-000000000001','ENRICHFIXTUREA','Enrichment Fixture A','unknown','https://amazon.de/hz/wishlist/ls/ENRICHFIXTUREA?tag=duhrrom-21','https://example.de/support','Deutschland','https://example.de/approved.jpg','{"imageApproved":true,"image":"https://example.de/approved.jpg","homepage":"https://example.de/","city":"Fixture City","descriptionApproved":true,"description":"Fixture public description"}'),
 ('c8100000-0000-4000-8000-000000000002','ENRICHFIXTUREB','Enrichment Fixture B','unknown','https://amazon.de/hz/wishlist/ls/ENRICHFIXTUREB?tag=duhrrom-21','https://example.org/support','','https://example.org/unapproved.jpg','{}');
-- A synthetic payload, never uploaded or decoded in production; the real JPEG validator is unit-tested separately.
insert into public.wishlist_finder_snapshots(candidate_id,source_kind,source_url,image_data,public_approved)
values
 ('c8100000-0000-4000-8000-000000000001','homepage','https://example.de/','data:image/jpeg;base64,'||repeat('A',160),true),
 ('c8100000-0000-4000-8000-000000000002','amazon','https://amazon.de/hz/wishlist/ls/ENRICHFIXTUREB','data:image/jpeg;base64,'||repeat('B',160),false);
set local role service_role;
select public.publish_discovered_wishlists(array['c8100000-0000-4000-8000-000000000001'::uuid,'c8100000-0000-4000-8000-000000000002'::uuid]);
reset role;
select set_config('toolya.fixture_public',(select id::text from public.wishlist_directory_profiles where display_name='Enrichment Fixture A'),true);
select set_config('toolya.fixture_private',(select id::text from public.wishlist_directory_profiles where display_name='Enrichment Fixture B'),true);
do $$ begin
 if not exists(select 1 from public.wishlist_directory_profiles where id=current_setting('toolya.fixture_public')::uuid and website='https://example.de/' and bio='Fixture public description' and city='Fixture City' and image_url='https://example.de/approved.jpg' and owner_id is null and managed_by_finder) then raise exception 'Approved profile fields lost';end if;
 if not exists(select 1 from public.wishlist_directory_profiles where id=current_setting('toolya.fixture_private')::uuid and image_url='') then raise exception 'Unapproved image published';end if;
end $$;
set local role anon;
do $$ begin
 if (select count(*) from public.wishlist_directory_snapshot(current_setting('toolya.fixture_public')::uuid))<>1 then raise exception 'Approved snapshot missing';end if;
 if exists(select 1 from public.wishlist_directory_snapshot(current_setting('toolya.fixture_private')::uuid)) then raise exception 'Unapproved snapshot leaked';end if;
 begin
  perform * from toolya_directory_internal.published_snapshot(current_setting('toolya.fixture_public')::uuid);
  raise exception 'Internal schema accessible';
 exception when insufficient_privilege then null;end;
end $$;
reset role;
set local role service_role;
select public.wishlist_admin_withdraw('53d185ba-d248-4e8e-899e-836e4090e87f','c8100000-0000-4000-8000-000000000001');
reset role;
set local role anon;
do $$ begin
 if exists(select 1 from public.wishlist_directory_snapshot(current_setting('toolya.fixture_public')::uuid)) then raise exception 'Withdrawn snapshot still visible';end if;
end $$;
reset role;
do $$
declare v_id uuid;
begin
 v_id:=public.wishlist_finder_record('{"list_key":"ENRICHCOUNTRYFIXTURE","name":"Domain Fixture","type":"unknown","wishlist_url":"https://amazon.de/hz/wishlist/ls/ENRICHCOUNTRYFIXTURE","source_url":"https://example.de/","country":""}','{}');
 perform public.wishlist_finder_record('{"list_key":"ENRICHCOUNTRYFIXTURE","name":"Ignored","type":"unknown","wishlist_url":"https://amazon.de/hz/wishlist/ls/ENRICHCOUNTRYFIXTURE","source_url":"https://example.de/","country":"Deutschland"}','{"countryEvidence":{"kind":"domain"}}');
 if not exists(select 1 from public.wishlist_discovery_candidates where wishlist_discovery_candidates.id=v_id and name='Domain Fixture' and country='Deutschland' and finder_review->>'countryOrigin'='domain') then raise exception 'Missing country not inferred';end if;
 update public.wishlist_discovery_candidates set country='Schweiz',finder_review='{"countryOrigin":"manual"}' where wishlist_discovery_candidates.id=v_id;
 perform public.wishlist_finder_record('{"list_key":"ENRICHCOUNTRYFIXTURE","name":"Ignored","type":"unknown","wishlist_url":"https://amazon.de/hz/wishlist/ls/ENRICHCOUNTRYFIXTURE","source_url":"https://example.de/","country":"Deutschland"}','{"countryEvidence":{"kind":"domain"}}');
 if not exists(select 1 from public.wishlist_discovery_candidates c where c.id=v_id and c.country='Schweiz' and c.finder_review->>'countryOrigin'='manual') then raise exception 'Manual country overwritten';end if;
end $$;
rollback;
\echo WISHLIST_FINDER_ENRICHMENT_PASS

begin;
do $$
begin
 if exists (
  select 1 from pg_class where oid in ('public.wishlist_finder_runs'::regclass,'public.wishlist_finder_presets'::regclass,
   'public.wishlist_finder_source_preferences'::regclass) and not relrowsecurity
 ) then raise exception 'Finder state must have RLS enabled'; end if;
 if has_table_privilege('authenticated','public.wishlist_finder_runs','select')
  or has_table_privilege('anon','public.wishlist_finder_presets','select')
  or has_table_privilege('authenticated','public.wishlist_finder_source_preferences','insert')
  or has_function_privilege('authenticated','public.wishlist_finder_record(jsonb,jsonb)','execute')
  or has_function_privilege('anon','public.wishlist_finder_record(jsonb,jsonb)','execute')
 then raise exception 'Finder state has a public grant'; end if;
 if not has_table_privilege('service_role','public.wishlist_finder_runs','update')
  or not has_function_privilege('service_role','public.wishlist_finder_record(jsonb,jsonb)','execute')
 then raise exception 'Finder service role is missing access'; end if;
end $$;

do $$
declare
 input jsonb := '{"list_key":"GUIDEDFIXTURE","name":"Finder Fixture","type":"unknown","wishlist_url":"https://amazon.de/hz/wishlist/ls/GUIDEDFIXTURE","source_url":"https://example.org/","country":""}';
 id_first uuid;
 id_repeat uuid;
begin
 id_first := public.wishlist_finder_record(input,'{"evidence":"Initial","imageOptions":[{"url":"https://example.org/brand.png"}]}');
 update public.wishlist_discovery_candidates set name='Reviewed Name',country='Schweiz',logo_url='https://example.org/approved.png',
  finder_review='{"imageApproved":true}' where id=id_first;
 id_repeat := public.wishlist_finder_record(input,'{"evidence":"New observation"}');
 if id_first<>id_repeat then raise exception 'Finder duplicated list on retry'; end if;
 if not exists (
  select 1 from public.wishlist_discovery_candidates where id=id_first and name='Reviewed Name' and country='Schweiz'
   and logo_url='https://example.org/approved.png' and finder_details->>'evidence'='New observation'
   and finder_review->>'imageApproved'='true'
 ) then raise exception 'Refresh did not preserve the manual review'; end if;
end $$;
rollback;

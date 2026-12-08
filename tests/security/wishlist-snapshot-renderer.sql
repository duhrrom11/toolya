\set ON_ERROR_STOP on
begin;
do $$ begin
 if has_table_privilege('anon','public.wishlist_snapshot_jobs','SELECT') or has_table_privilege('authenticated','public.wishlist_snapshot_optouts','INSERT') or has_function_privilege('authenticated','public.wishlist_snapshot_claim(text)','EXECUTE') or has_function_privilege('anon','public.wishlist_snapshot_finish(text,uuid,text,text,text)','EXECUTE') then raise exception 'Renderer access leaked';end if;
end $$;
-- Disposable fixtures only.
update public.wishlist_discovery_candidates set status='dismissed' where status='new';
insert into public.wishlist_discovery_candidates(id,list_key,name,type,wishlist_url,source_url,country,logo_url)
select ('c8200000-0000-4000-8000-'||lpad(i::text,12,'0'))::uuid,'RENDERFIXTURE'||i,'Fixture '||i,'unknown','https://amazon.de/hz/wishlist/ls/RENDERFIXTURE'||i,'https://example.org/','','' from generate_series(1,7) i;
set local role service_role;
do $$
declare j jsonb; lease uuid; cid uuid; first_id uuid; image text:='data:image/jpeg;base64,'||repeat('A',160);
begin
 j:=public.wishlist_snapshot_claim('123:1'); lease:=(j->>'lease')::uuid; cid:=(j->>'id')::uuid;first_id:=cid;
 if lease is null then raise exception 'Missing claim';end if;
 if public.wishlist_snapshot_finish('456:1',lease,'homepage','https://example.org/',image)<>'invalid' then raise exception 'Foreign lease accepted';end if;
 if public.wishlist_snapshot_finish('123:1',lease,'homepage','https://example.org/',image)<>'saved' then raise exception 'Capture not saved';end if;
 if not exists(select 1 from public.wishlist_finder_snapshots where candidate_id=cid and not public_approved and review_mode='automated' and published_profile_id is null) then raise exception 'Capture not private';end if;
 perform public.wishlist_snapshot_remove_and_opt_out(first_id);
 for i in 2..5 loop
  j:=public.wishlist_snapshot_claim('123:1');lease:=(j->>'lease')::uuid;cid:=(j->>'id')::uuid;
  if lease is null or cid=first_id then raise exception 'Missing claim or opt-out ignored';end if;
  if i=2 then
   insert into public.wishlist_finder_snapshots(candidate_id,source_kind,source_url,image_data,public_approved) values(cid,'homepage','https://example.org/',image,true);
   if public.wishlist_snapshot_finish('123:1',lease,'homepage','https://example.org/',image)<>'skipped' then raise exception 'Manual image overwritten';end if;
   if not exists(select 1 from public.wishlist_finder_snapshots where candidate_id=cid and public_approved) then raise exception 'Manual approval lost';end if;
  else
   if public.wishlist_snapshot_finish('123:1',lease,null,null,null)<>'failed' then raise exception 'Failed capture not recorded';end if;
  end if;
 end loop;
 if public.wishlist_snapshot_claim('999:1') is not null then raise exception 'Daily quota exceeded';end if;
end $$;
reset role;
rollback;
\echo WISHLIST_SNAPSHOT_QUEUE_PASS

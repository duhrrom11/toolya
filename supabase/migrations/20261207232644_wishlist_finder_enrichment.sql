begin;
set local lock_timeout = '4s';
-- Preserve existing preferences; Facebook is additionally blocked in the authenticated handler.
alter table public.wishlist_finder_source_preferences add column blocked boolean not null default false;

-- Actual JPEG captures are bounded and are not included in finder lists.
create table public.wishlist_finder_snapshots (
 candidate_id uuid primary key references public.wishlist_discovery_candidates(id) on delete cascade,
 source_kind text not null check(source_kind in ('homepage','amazon')),
 source_url text not null check(length(source_url)<=2048 and source_url ~ '^https://'),
 image_data text not null check(length(image_data) between 150 and 270000 and image_data ~ '^data:image/jpeg;base64,[A-Za-z0-9+/]+={0,2}$'),
 captured_at timestamptz not null default now(),
 public_approved boolean not null default false,
 review_mode text not null default 'manual' check(review_mode in ('manual','automated')),
 published_profile_id uuid references public.wishlist_directory_profiles(id) on delete set null
);
alter table public.wishlist_finder_snapshots enable row level security;
revoke all on public.wishlist_finder_snapshots from public,anon,authenticated;
grant select,insert,update,delete on public.wishlist_finder_snapshots to service_role;
grant select(source_kind,image_data,captured_at,published_profile_id,public_approved) on public.wishlist_finder_snapshots to toolya_directory_reader;
create policy wishlist_snapshot_projection on public.wishlist_finder_snapshots for select to toolya_directory_reader using (
 public_approved and published_profile_id is not null and exists (
 select 1 from public.wishlist_directory_profiles p where p.id=published_profile_id and p.visibility='directory'
 ));
-- Match the existing restricted public-directory projection role; do not grant raw table access.
grant create on schema toolya_directory_internal to toolya_directory_reader;
create function toolya_directory_internal.published_snapshot(p_profile uuid)
returns table(source_kind text,image_data text,captured_at timestamptz)
language sql stable security definer set search_path='' set row_security=on as $$
 select s.source_kind,s.image_data,s.captured_at from public.wishlist_finder_snapshots s
 where s.published_profile_id=p_profile and s.public_approved order by s.captured_at desc limit 1
$$;
alter function toolya_directory_internal.published_snapshot(uuid) owner to toolya_directory_reader;
set local role toolya_directory_reader;
revoke all on function toolya_directory_internal.published_snapshot(uuid) from public,anon,authenticated,service_role;
grant execute on function toolya_directory_internal.published_snapshot(uuid) to postgres,anon,authenticated,service_role;
reset role;
revoke create on schema toolya_directory_internal from toolya_directory_reader;
create function public.wishlist_directory_snapshot(p_profile uuid)
returns table(source_kind text,image_data text,captured_at timestamptz)
language sql stable security invoker set search_path=''
begin atomic
 select * from toolya_directory_internal.published_snapshot(p_profile);
end;
revoke all on function public.wishlist_directory_snapshot(uuid) from public;
grant execute on function public.wishlist_directory_snapshot(uuid) to anon,authenticated,service_role;

-- Only fill missing country on new, unreviewed candidates where a country domain supplies the inference.
-- Existing published identity, URLs, owner and personal data are untouched by this migration.
with inferred as (
 select c.id,case lower(substring(coalesce(nullif(c.finder_review->>'homepage',''),nullif(c.finder_details->>'homepage',''),
 case when c.finder_details->'countryEvidence'->>'kind'='domain' then c.finder_details->'countryEvidence'->>'source' when not (c.finder_details ? 'resultSource') then c.source_url else '' end)
 from '^https://[^/:?#]+\.([a-zA-Z]{2})(?:[/:?#]|$)'))
 when 'de' then 'Deutschland' when 'at' then 'Österreich' when 'ch' then 'Schweiz' when 'li' then 'Liechtenstein'
 when 'lu' then 'Luxemburg' when 'fr' then 'France' when 'be' then 'Belgique' when 'nl' then 'Nederland'
 when 'uk' then 'United Kingdom' when 'ie' then 'Ireland' when 'us' then 'United States' when 'ca' then 'Canada'
 when 'au' then 'Australia' when 'es' then 'España' when 'it' then 'Italia' when 'jp' then '日本'
 when 'se' then 'Sverige' when 'pl' then 'Polska' end as country
 from public.wishlist_discovery_candidates c
 where c.status='new' and btrim(c.country)='' and not (c.finder_review ? 'countryOrigin')
 and coalesce(c.finder_review->>'homepageDisabled','false')<>'true'
)
update public.wishlist_discovery_candidates c set country=i.country,
 finder_review=c.finder_review||jsonb_build_object('countryOrigin','domain')
 from inferred i where c.id=i.id and i.country is not null;

CREATE OR REPLACE FUNCTION public.publish_discovered_wishlists(candidate_ids uuid[])
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare c record; n integer=0; d integer=0; actor uuid; pid uuid; approved_logo text;
begin
 actor := '53d185ba-d248-4e8e-899e-836e4090e87f'::uuid; -- Edge endpoint verifies the authenticated admin before using service_role.
 if cardinality(candidate_ids)>200 then raise exception 'Maximal 200 pro Stapel'; end if;
 perform pg_advisory_xact_lock(77171117);
 for c in select * from public.wishlist_discovery_candidates where id=any(candidate_ids) and status='new' for update loop
  if exists(select 1 from public.wishlist_imported_entries where list_key=c.list_key)
   or exists(select 1 from public.wishlist_directory_lists l where public.wishlist_link_key(l.url)=c.list_key)
   or exists(select 1 from public.wishlist_amazon_publications where public.wishlist_link_key(amazon_url)=c.list_key) then
    update public.wishlist_discovery_candidates set status='duplicate' where id=c.id; d:=d+1;
  else
   pid:=gen_random_uuid();
   approved_logo:=case when c.finder_review->>'imageApproved'='true' and c.finder_review->>'image'=c.logo_url then c.logo_url else '' end;
   insert into public.wishlist_directory_profiles(id,owner_id,kind,display_name,country,image_url,visibility,show_other_lists,managed_by_finder,website,city,bio)
   values(pid,null,'organization',c.name,c.country,approved_logo,'directory',true,true,
    case when c.finder_review->>'homepageDisabled'='true' then '' else coalesce(c.finder_review->>'homepage','') end,
    coalesce(c.finder_review->>'city',''),
    case when c.finder_review->>'descriptionApproved'='true' then coalesce(c.finder_review->>'description','') else '' end);
   insert into public.wishlist_directory_lists(id,profile_id,name,url,visibility) values(pid,pid,c.name,c.wishlist_url,'directory');
   insert into public.wishlist_imported_entries(id,list_key,display_name,logo_url,wishlist_url,source_url,country,migrated_to_directory)
   values(pid,c.list_key,c.name,approved_logo,c.wishlist_url,c.source_url,c.country,true);
   update public.wishlist_discovery_candidates set status='published',logo_url=approved_logo where id=c.id;
   update public.wishlist_finder_snapshots set published_profile_id=pid where candidate_id=c.id and public_approved;
   insert into public.wishlist_admin_audit(actor_id,action,entity_id,details) values(actor,'finder_publish',pid,jsonb_build_object('candidate',c.id));
   n:=n+1;
  end if;
 end loop;
 return jsonb_build_object('published',n,'duplicates',d);
end $function$;

CREATE OR REPLACE FUNCTION public.wishlist_admin_withdraw(p_actor uuid, p_candidate uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare c record; i record; p record; l record;
begin
 if p_actor is distinct from '53d185ba-d248-4e8e-899e-836e4090e87f'::uuid then raise exception 'Nicht berechtigt'; end if;
 perform pg_advisory_xact_lock(77171117);
 select * into strict c from public.wishlist_discovery_candidates where id=p_candidate and status='published' for update;
 select * into strict i from public.wishlist_imported_entries where list_key=c.list_key and migrated_to_directory and display_name=c.name and logo_url=c.logo_url and wishlist_url=c.wishlist_url and source_url=c.source_url and country=c.country and created_at>=c.found_at for update;
 select * into strict p from public.wishlist_directory_profiles where id=i.id and owner_id is null and managed_by_finder for update;
 select * into strict l from public.wishlist_directory_lists where id=i.id and profile_id=p.id for update;
 if p.display_name<>i.display_name or p.image_url<>i.logo_url or p.country<>i.country or p.bio<>(case when c.finder_review->>'descriptionApproved'='true' then coalesce(c.finder_review->>'description','') else '' end)
 or p.city<>coalesce(c.finder_review->>'city','') or p.website<>(case when c.finder_review->>'homepageDisabled'='true' then '' else coalesce(c.finder_review->>'homepage','') end) or l.url<>i.wishlist_url or l.name<>p.display_name or l.occasion<>'' or p.visibility<>'directory' or l.visibility<>'directory' or p.updated_at>greatest(p.created_at,l.created_at) or l.updated_at>greatest(p.created_at,l.created_at) or (select count(*) from public.wishlist_directory_lists where profile_id=p.id)<>1 then raise exception 'Eintrag wurde verändert; bitte manuell verwalten'; end if;
 update public.wishlist_directory_lists set visibility='private' where id=l.id;
 update public.wishlist_directory_profiles set visibility='private' where id=p.id;
 update public.wishlist_discovery_candidates set status='dismissed' where id=c.id;
 insert into public.wishlist_admin_audit(actor_id,action,entity_id,details) values(p_actor,'finder_withdraw',p.id,jsonb_build_object('candidate',c.id));
 return jsonb_build_object('ok',true);
end $function$;

revoke all on function public.publish_discovered_wishlists(uuid[]) from public,anon,authenticated;
grant execute on function public.publish_discovered_wishlists(uuid[]) to service_role;
revoke all on function public.wishlist_admin_withdraw(uuid,uuid) from public,anon,authenticated;
grant execute on function public.wishlist_admin_withdraw(uuid,uuid) to service_role;

-- Fill only a missing, unreviewed country on re-discovery. Never replace a reviewed name, image or country.
create or replace function public.wishlist_finder_record(p_candidate jsonb,p_details jsonb)
returns uuid language plpgsql security invoker set search_path='' as $$
declare candidate_id uuid; origin text;
begin
 origin:=case when p_details->'countryEvidence'->>'kind' in ('domain','address') then p_details->'countryEvidence'->>'kind' else null end;
 insert into public.wishlist_discovery_candidates(list_key,name,type,wishlist_url,source_url,country,finder_details,finder_review)
 values(p_candidate->>'list_key',p_candidate->>'name',p_candidate->>'type',p_candidate->>'wishlist_url',p_candidate->>'source_url',
  coalesce(p_candidate->>'country',''),p_details,
  case when origin is not null and coalesce(p_candidate->>'country','')<>'' then jsonb_build_object('countryOrigin',origin) else '{}'::jsonb end)
 on conflict(list_key) do update set finder_details=excluded.finder_details,
  country=case when wishlist_discovery_candidates.status='new' and btrim(wishlist_discovery_candidates.country)='' and not (wishlist_discovery_candidates.finder_review ? 'countryOrigin') then excluded.country else wishlist_discovery_candidates.country end,
  finder_review=case when wishlist_discovery_candidates.status='new' and btrim(wishlist_discovery_candidates.country)='' and not (wishlist_discovery_candidates.finder_review ? 'countryOrigin') and excluded.country<>'' then wishlist_discovery_candidates.finder_review||excluded.finder_review else wishlist_discovery_candidates.finder_review end
 returning id into candidate_id;
 return candidate_id;
end $$;
revoke all on function public.wishlist_finder_record(jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.wishlist_finder_record(jsonb,jsonb) to service_role;
commit;

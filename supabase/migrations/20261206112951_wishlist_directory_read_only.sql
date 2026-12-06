-- Restrict the public directory projection to its intended read-only API.
-- ALL also covers PostgreSQL 17 MAINTAIN; preserve service_role grants and the view contract.
begin;
revoke all privileges on public.wishlist_directory from public, anon, authenticated;
grant select on public.wishlist_directory to anon, authenticated;
-- Archived imports must not bypass a managed profile's later visibility changes.
-- Unmigrated public imports remain readable; service_role retains provenance access.
alter policy "Public imported wishlist links" on public.wishlist_imported_entries
  using (not migrated_to_directory);

-- A public invoker view must not grant its callers raw access to owner-only tables.
-- The fixed projection runs as a dedicated RLS-bound role, never as postgres.
-- Deliberately fail if the role/schema already exists; do not adopt unknown privileges.
create role toolya_directory_reader nologin noinherit nosuperuser nocreatedb nocreaterole noreplication nobypassrls;
grant toolya_directory_reader to postgres with inherit false, set true;
create schema toolya_directory_internal;
revoke all on schema toolya_directory_internal from public, anon, authenticated, service_role;
grant usage, create on schema toolya_directory_internal to toolya_directory_reader;
grant usage on schema public to toolya_directory_reader;
grant select (id,display_name,country,city,bio,interests,created_at,updated_at,image_url,managed_by_finder,visibility)
 on public.wishlist_directory_profiles to toolya_directory_reader;
grant select (id,profile_id,name,url,occasion,visibility,created_at,updated_at)
 on public.wishlist_directory_lists to toolya_directory_reader;
grant select (id,display_name,country,wishlist_url,created_at,logo_url,source_url,migrated_to_directory)
 on public.wishlist_imported_entries to toolya_directory_reader;

-- These policies do not apply to anon/authenticated; existing owner-only policies stay unchanged.
create policy wishlist_projection_public_profiles on public.wishlist_directory_profiles
 for select to toolya_directory_reader using (visibility='directory');
create policy wishlist_projection_public_lists on public.wishlist_directory_lists
 for select to toolya_directory_reader using (visibility='directory' and exists (
  select 1 from public.wishlist_directory_profiles p where p.id=profile_id and p.visibility='directory'));
create policy wishlist_projection_imports on public.wishlist_imported_entries
 for select to toolya_directory_reader using (not migrated_to_directory or exists (
  select 1 from public.wishlist_directory_profiles p where p.id=wishlist_imported_entries.id and p.visibility='directory'));

-- Fixed, argument-free query, same published columns/visibility as the former view.
-- This internal function is intentionally SECURITY DEFINER under a non-owner, non-BYPASSRLS role.
-- It is not a public RPC; callers need EXECUTE through the view, not schema USAGE.
create function toolya_directory_internal.published_directory()
 returns table (user_id uuid, display_name text, country text, city text, bio text,
 interests text[], lists jsonb, created_at timestamptz, updated_at timestamptz,
 logo_url text, source_url text, imported boolean)
 language sql stable security definer set search_path=pg_catalog,pg_temp set row_security=on
 as $projection$
 select p.id,p.display_name,p.country,p.city,p.bio,p.interests,
 coalesce(l.lists,'[]'::jsonb),p.created_at,greatest(p.updated_at,l.updated_at),
 p.image_url,coalesce(i.source_url,''),p.managed_by_finder
 from public.wishlist_directory_profiles p
 left join public.wishlist_imported_entries i on i.id=p.id and i.migrated_to_directory
 left join lateral (
  select jsonb_agg(jsonb_build_object('id',d.id,'name',d.name,'url',d.url,'occasion',d.occasion) order by d.created_at,d.id) lists,
         max(d.updated_at) updated_at
  from public.wishlist_directory_lists d where d.profile_id=p.id and d.visibility='directory'
 ) l on true
 where p.visibility='directory'
 union all
 select i.id,i.display_name,i.country,'','',array[]::text[],
 jsonb_build_array(jsonb_build_object('id',i.id,'name','Wunschliste','url',i.wishlist_url,'occasion','')),
 i.created_at,i.created_at,i.logo_url,i.source_url,true
 from public.wishlist_imported_entries i where not i.migrated_to_directory
 $projection$;
alter function toolya_directory_internal.published_directory() owner to toolya_directory_reader;
set local role toolya_directory_reader;
revoke all on function toolya_directory_internal.published_directory() from public, anon, authenticated, service_role;
grant execute on function toolya_directory_internal.published_directory() to postgres, anon, authenticated, service_role;
reset role;
revoke create on schema toolya_directory_internal from toolya_directory_reader;

-- Replace in place: preserve view identity, column names/order/types, dependencies, and read ACL.
create or replace view public.wishlist_directory with (security_invoker=true,security_barrier=true) as
 select user_id,display_name,country,city,bio,interests,lists,created_at,updated_at,logo_url,source_url,imported
 from toolya_directory_internal.published_directory();
commit;

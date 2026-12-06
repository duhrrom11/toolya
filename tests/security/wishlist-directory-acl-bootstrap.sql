-- Disposable PostgreSQL only. Model production ACL before the draft migration.
grant all privileges on public.wishlist_directory to public,anon,authenticated;
-- Make the JWT fixture distinguish anonymous sign-ins as well as account IDs.
create or replace function auth.jwt() returns jsonb language sql stable as $$
 select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb
$$;

-- Capture the existing projection before changing it, using the same disposable session.
do $capture$
begin
 execute 'create temp view legacy_directory_baseline as '||pg_get_viewdef('public.wishlist_directory'::regclass,true);
end $capture$;
create temp table directory_view_contract as select 'public.wishlist_directory'::regclass::oid original_oid;
-- Match the managed Supabase migration user: database owner, CREATEROLE and BYPASSRLS,
-- but NOT SUPERUSER. These statements run only in the throwaway CI container.
create role fixture_cluster_admin login superuser;
grant anon, authenticated, service_role to postgres with inherit false, set true;
alter role postgres nosuperuser createrole createdb bypassrls;

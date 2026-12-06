-- Disposable PostgreSQL only. Model production ACL before the draft migration.
grant all privileges on public.wishlist_directory to public,anon,authenticated;
-- Make the JWT fixture distinguish anonymous sign-ins as well as account IDs.
create or replace function auth.jwt() returns jsonb language sql stable as $$
 select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb
$$;

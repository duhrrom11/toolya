-- Fixture-only adapter for actual PostgREST JWT claims. NEVER apply to Supabase.
create or replace function auth.uid() returns uuid language sql stable as $uid$
 select coalesce(nullif(current_setting('request.jwt.claim.sub',true),''),
   nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'sub')::uuid
$uid$;
create role toolya_rest_fixture login noinherit nosuperuser nocreatedb nocreaterole nobypassrls password 'local-fixture-http-only';
grant anon, authenticated, service_role to toolya_rest_fixture with inherit false, set true;
commit;

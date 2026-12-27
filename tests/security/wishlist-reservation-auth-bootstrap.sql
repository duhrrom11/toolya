-- Only for the second disposable database, AFTER the genuine Auth server has
-- migrated its own schema. Never manufacture users or session rows here.
create role toolya_rest_fixture login noinherit nosuperuser password 'local-fixture-http-only';
grant anon,authenticated,service_role to toolya_rest_fixture with inherit false,set true;
grant usage on schema auth to anon,authenticated,service_role;
-- Supabase's PostgREST claim helpers; GoTrue standalone does not need them.
create or replace function auth.uid() returns uuid language sql stable as $$
 select (nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'sub')::uuid
$$;
create or replace function auth.jwt() returns jsonb language sql stable as $$
 select coalesce(nullif(current_setting('request.jwt.claims',true),'')::jsonb,'{}'::jsonb)
$$;
-- Minimal public-source fixture. The adjacent privacy job steps already replay
-- the actual directory migrations and verify their ACL, links and visibility.
create table public.wishlist_directory_profiles (
 id uuid primary key,owner_id uuid not null references auth.users(id) on delete cascade,
 kind text not null,managed_by_finder boolean not null default false,
 visibility text not null,updated_at timestamptz not null default now()
);
create table public.wishlist_directory_lists (
 id uuid primary key,profile_id uuid not null references public.wishlist_directory_profiles(id) on delete cascade,
 name text not null,url text not null,visibility text not null,updated_at timestamptz not null default now()
);
create function public.wishlist_link_key(value text) returns text language sql immutable as $$
 select case when value='https://amazon.de/hz/wishlist/ls/GIFTAUTHFIXTURE' then 'gift-auth-fixture' end
$$;
revoke all on public.wishlist_directory_profiles,public.wishlist_directory_lists from public,anon,authenticated,service_role;

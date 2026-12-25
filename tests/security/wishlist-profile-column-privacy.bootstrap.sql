-- Disposable database only: the live privilege state before the hardening migration.
\set ON_ERROR_STOP on
do $$ begin
 if not exists(select 1 from pg_roles where rolname='anon') then create role anon; end if;
 if not exists(select 1 from pg_roles where rolname='authenticated') then create role authenticated; end if;
end $$;
create schema if not exists auth;
grant usage on schema auth, public to anon, authenticated;
create or replace function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
create table public.wishlist_profiles(user_id uuid primary key,handle text unique,display_name text,bio text,avatar_url text,created_at timestamptz default now(),first_name text,last_name text,country text);
alter table public.wishlist_profiles enable row level security;
grant select on public.wishlist_profiles to anon;
grant select,insert,update,delete on public.wishlist_profiles to authenticated;
grant select(user_id,first_name,last_name,country,display_name,handle) on public.wishlist_profiles to anon,authenticated;
grant insert(first_name,last_name,country),update(first_name,last_name,country) on public.wishlist_profiles to authenticated;
create policy r on public.wishlist_profiles for select to anon,authenticated using(true);
create policy i on public.wishlist_profiles for insert to authenticated with check(auth.uid()=user_id);
create policy u on public.wishlist_profiles for update to authenticated using(auth.uid()=user_id) with check(auth.uid()=user_id);
create policy d on public.wishlist_profiles for delete to authenticated using(auth.uid()=user_id);
create table public.wishlist_amazon_publications(id int primary key,user_id uuid);
create table public.wishlist_amazon_publication_products(id int primary key,publication_id int);
create table public.dashboard_preferences(user_id uuid,v text);
create table public.dashboard_reminders(user_id uuid,v text);
create table public.dashboard_shopping_items(user_id uuid,v text);
create table public.dashboard_tasks(user_id uuid,v text);
grant all on public.dashboard_preferences,public.dashboard_reminders,public.dashboard_shopping_items,public.dashboard_tasks to authenticated;
grant insert,delete,truncate,references,trigger on public.wishlist_amazon_publications to anon;
grant select,delete,truncate,references,trigger on public.wishlist_amazon_publications to authenticated;
grant truncate,references,trigger on public.wishlist_amazon_publication_products to anon;
grant select,truncate,references,trigger on public.wishlist_amazon_publication_products to authenticated;
create function public.search_public_amazon_wishlists(text default '',integer default 24,integer default 0) returns table(first_name text) language sql stable security invoker set search_path='' as $$ select p.first_name from public.wishlist_profiles p $$;
insert into public.wishlist_profiles values
 ('aa000000-0000-4000-8000-000000000001','fixture_a','Fixture A','bio',null,now(),'Vor','Nach','Land'),
 ('aa000000-0000-4000-8000-000000000002','fixture_b','Fixture B','',null,now(),'V2','N2','L2');

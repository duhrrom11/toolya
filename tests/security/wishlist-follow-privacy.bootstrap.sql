-- Disposable database only.
\set ON_ERROR_STOP on
do $$ begin
 if not exists(select 1 from pg_roles where rolname='anon') then create role anon; end if;
 if not exists(select 1 from pg_roles where rolname='authenticated') then create role authenticated; end if;
 if not exists(select 1 from pg_roles where rolname='service_role') then create role service_role; end if;
end $$;
create schema auth;
grant usage on schema auth, public to anon, authenticated;
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
create table public.wishlist_profiles(user_id uuid primary key);
alter table public.wishlist_profiles enable row level security;
create table public.wishlist_follows(follower_id uuid not null references public.wishlist_profiles on delete cascade,followed_id uuid not null references public.wishlist_profiles on delete cascade,created_at timestamptz not null default now(),primary key(follower_id,followed_id),check(follower_id<>followed_id));
alter table public.wishlist_follows enable row level security;
grant select on public.wishlist_follows to anon;
grant select,insert,delete on public.wishlist_follows to authenticated;
create policy "wishlist follows public read" on public.wishlist_follows for select to anon,authenticated using(true);
create policy "wishlist follows owner insert" on public.wishlist_follows for insert to authenticated with check((select auth.uid())=follower_id);
create policy "wishlist follows owner delete" on public.wishlist_follows for delete to authenticated using((select auth.uid())=follower_id);
insert into public.wishlist_profiles select ('a0000000-0000-4000-8000-00000000000'||i)::uuid from generate_series(1,4) i;
insert into public.wishlist_follows(follower_id,followed_id) values
 ('a0000000-0000-4000-8000-000000000001','a0000000-0000-4000-8000-000000000002'),
 ('a0000000-0000-4000-8000-000000000003','a0000000-0000-4000-8000-000000000002'),
 ('a0000000-0000-4000-8000-000000000003','a0000000-0000-4000-8000-000000000004');

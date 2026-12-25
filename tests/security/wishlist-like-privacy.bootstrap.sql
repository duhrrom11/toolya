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
create table public.wishlist_lists(id uuid primary key,user_id uuid not null,visibility text not null default 'private',archived boolean not null default false);
alter table public.wishlist_lists enable row level security;
grant select on public.wishlist_lists to authenticated;
create policy lists_read on public.wishlist_lists for select to authenticated using(user_id=(select auth.uid()) or (visibility='public' and archived=false));
create table public.wishlist_collection_likes(list_id uuid not null references public.wishlist_lists on delete cascade,user_id uuid not null,created_at timestamptz not null default now(),primary key(list_id,user_id));
alter table public.wishlist_collection_likes enable row level security;
grant select on public.wishlist_collection_likes to anon;
grant select,insert,delete on public.wishlist_collection_likes to authenticated;
create policy "collection likes public read" on public.wishlist_collection_likes for select to anon,authenticated using(exists(select 1 from public.wishlist_lists l where l.id=wishlist_collection_likes.list_id and l.visibility='public' and l.archived=false));
create policy "collection likes owner insert" on public.wishlist_collection_likes for insert to authenticated with check(user_id=(select auth.uid()) and exists(select 1 from public.wishlist_lists l where l.id=wishlist_collection_likes.list_id and l.visibility='public' and l.archived=false));
create policy "collection likes owner delete" on public.wishlist_collection_likes for delete to authenticated using(user_id=(select auth.uid()));
create function public.wishlist_collection_like_counts(p_list_ids uuid[]) returns table(list_id uuid,like_count bigint) language sql stable set search_path='' as $$ select cl.list_id,count(*)::bigint from public.wishlist_collection_likes cl join public.wishlist_lists l on l.id=cl.list_id where cl.list_id=any(p_list_ids) and l.visibility='public' and l.archived=false group by cl.list_id $$;
grant execute on function public.wishlist_collection_like_counts(uuid[]) to anon,authenticated,service_role;
insert into public.wishlist_lists values
 ('b0000000-0000-4000-8000-000000000001','a0000000-0000-4000-8000-000000000001','public',false),
 ('b0000000-0000-4000-8000-000000000002','a0000000-0000-4000-8000-000000000001','private',false),
 ('b0000000-0000-4000-8000-000000000003','a0000000-0000-4000-8000-000000000001','public',true);
insert into public.wishlist_collection_likes(list_id,user_id) values
 ('b0000000-0000-4000-8000-000000000001','a0000000-0000-4000-8000-000000000002'),
 ('b0000000-0000-4000-8000-000000000001','a0000000-0000-4000-8000-000000000003'),
 ('b0000000-0000-4000-8000-000000000002','a0000000-0000-4000-8000-000000000002'),
 ('b0000000-0000-4000-8000-000000000003','a0000000-0000-4000-8000-000000000002');

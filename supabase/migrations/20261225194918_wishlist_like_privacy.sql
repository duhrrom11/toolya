-- Who likes a public list is visible only to that person and to the owner of the list.
-- Signed-in accounts still read the totals. No row is changed or deleted.
create or replace function public.wishlist_collection_like_counts(p_list_ids uuid[])
returns table(list_id uuid, like_count bigint)
language sql stable security definer set search_path = '' as $$
 select cl.list_id, count(*)::bigint
 from public.wishlist_collection_likes cl join public.wishlist_lists l on l.id = cl.list_id
 where cl.list_id = any(p_list_ids) and cardinality(p_list_ids) <= 1000
  and l.visibility = 'public' and l.archived = false
 group by cl.list_id
$$;
revoke all on function public.wishlist_collection_like_counts(uuid[]) from public, anon, authenticated, service_role;
grant execute on function public.wishlist_collection_like_counts(uuid[]) to authenticated;

drop policy if exists "collection likes public read" on public.wishlist_collection_likes;
drop policy if exists "collection likes participants read" on public.wishlist_collection_likes;
create policy "collection likes participants read" on public.wishlist_collection_likes
 for select to authenticated using (
  user_id = (select auth.uid())
  or exists (select 1 from public.wishlist_lists l where l.id = wishlist_collection_likes.list_id
   and l.user_id = (select auth.uid()) and l.visibility = 'public' and l.archived = false));
revoke select on public.wishlist_collection_likes from anon;

-- Follow relations become visible only to the two accounts involved.
-- Everyone may still read the totals. No row is changed or deleted.
create or replace function public.wishlist_follow_counts(p_profile_ids uuid[])
returns table(profile_id uuid, followers bigint, following bigint)
language sql stable security definer set search_path = '' as $$
 select p.user_id,
  (select count(*) from public.wishlist_follows f where f.followed_id = p.user_id),
  (select count(*) from public.wishlist_follows f where f.follower_id = p.user_id)
 from public.wishlist_profiles p
 where p.user_id = any(p_profile_ids) and cardinality(p_profile_ids) <= 100
$$;
revoke all on function public.wishlist_follow_counts(uuid[]) from public, anon, authenticated, service_role;
grant execute on function public.wishlist_follow_counts(uuid[]) to anon, authenticated;

drop policy if exists "wishlist follows public read" on public.wishlist_follows;
drop policy if exists "wishlist follows participants read" on public.wishlist_follows;
create policy "wishlist follows participants read" on public.wishlist_follows
 for select to authenticated using ((select auth.uid()) in (follower_id, followed_id));
revoke select on public.wishlist_follows from anon;

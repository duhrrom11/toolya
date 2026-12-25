-- Privacy hardening. No rows are read, changed or deleted.
-- 1) Legacy columns first_name, last_name and country stay stored, but the public
--    API roles may only read the profile fields that the product actually shows.
revoke select on public.wishlist_profiles from anon, authenticated;
revoke select (first_name, last_name, country) on public.wishlist_profiles from anon, authenticated;
grant select (user_id, handle, display_name, bio, avatar_url, created_at) on public.wishlist_profiles to anon, authenticated;

-- 2) Retired search that joins those columns; no client calls it any more.
revoke execute on function public.search_public_amazon_wishlists(text, integer, integer) from public, anon, authenticated;

-- 3) Remove table privileges that the API never needs (TRUNCATE, TRIGGER, REFERENCES, anonymous writes).
revoke all on public.dashboard_preferences, public.dashboard_reminders, public.dashboard_shopping_items, public.dashboard_tasks from anon, authenticated;
grant select, insert, update, delete on public.dashboard_preferences, public.dashboard_reminders, public.dashboard_shopping_items, public.dashboard_tasks to authenticated;
revoke all on public.wishlist_amazon_publications, public.wishlist_amazon_publication_products from anon, authenticated;
grant select, delete on public.wishlist_amazon_publications to authenticated;
grant select on public.wishlist_amazon_publication_products to authenticated;

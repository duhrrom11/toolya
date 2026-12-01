-- Restrict the public directory projection to its intended read-only API.
-- Keep the existing security barrier and explicit visibility filtering.
begin;
revoke insert, update, delete, truncate, references, trigger on public.wishlist_directory from public, anon, authenticated;
grant select on public.wishlist_directory to anon, authenticated;
commit;

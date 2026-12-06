-- Restrict the public directory projection to its intended read-only API.
-- ALL also covers PostgreSQL 17 MAINTAIN; preserve service_role grants and the view contract.
begin;
revoke all privileges on public.wishlist_directory from public, anon, authenticated;
grant select on public.wishlist_directory to anon, authenticated;
-- Archived imports must not bypass a managed profile's later visibility changes.
-- Unmigrated public imports remain readable; service_role retains provenance access.
alter policy "Public imported wishlist links" on public.wishlist_imported_entries
  using (not migrated_to_directory);
commit;

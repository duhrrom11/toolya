-- Run after the directory ACL migration in isolated PostgreSQL.
do $test$
begin
 if not has_table_privilege('anon','public.wishlist_directory','SELECT') or not has_table_privilege('authenticated','public.wishlist_directory','SELECT') then
  raise exception 'Public directory read access regressed';
 end if;
 if has_table_privilege('anon','public.wishlist_directory','INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') or has_table_privilege('authenticated','public.wishlist_directory','INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') then
  raise exception 'Unexpected directory mutation privilege';
 end if;
 if not exists(select 1 from pg_class where oid='public.wishlist_directory'::regclass and reloptions @> array['security_barrier=true']) then
  raise exception 'Directory security barrier missing';
 end if;
end $test$;

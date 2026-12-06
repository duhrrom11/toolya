-- Disposable CI only, after the existing directory migration assertions.
-- Reproduce the actual admin-backfill preconditions without real account data.
alter table auth.users add column email text, add column raw_app_meta_data jsonb default '{}'::jsonb;
insert into auth.users(id,email,raw_app_meta_data)
values ('b0000000-0000-4000-8000-000000000001','info@toolya.app','{"toolya_stats_admin":true}');
-- Older fixture import used an untagged URL; normalize for the actual backfill constraint.
update public.wishlist_imported_entries set wishlist_url=regexp_replace(wishlist_url,'[?].*$','')||'?tag=duhrrom-21';

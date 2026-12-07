-- Disposable database fixture only; starts a transaction for SQL or HTTP acceptance.
begin;
-- Fixture accounts A/B already exist. Public, link-only, private and archived data are deliberately distinct.
insert into public.wishlist_directory_profiles(id,owner_id,kind,display_name,country,first_name,last_name,visibility,managed_by_finder)
values
 ('b1000000-0000-4000-8000-000000000001','a2222222-2222-4222-8222-222222222222','person','Public Fixture','DE','Public','Fixture','directory',false),
 ('b1000000-0000-4000-8000-000000000002','a2222222-2222-4222-8222-222222222222','organization','Link Fixture','DE','','','link',true),
 ('b1000000-0000-4000-8000-000000000003','a2222222-2222-4222-8222-222222222222','organization','Private Fixture','DE','','','private',true);
insert into public.wishlist_directory_lists(id,profile_id,name,url,visibility)
values
 ('b2000000-0000-4000-8000-000000000001','b1000000-0000-4000-8000-000000000001','Public fixture list','https://amazon.de/hz/wishlist/ls/ACLFIXTURE1?tag=duhrrom-21','directory'),
 ('b2000000-0000-4000-8000-000000000002','b1000000-0000-4000-8000-000000000001','Link fixture list','https://amazon.de/hz/wishlist/ls/ACLFIXTURE2?tag=duhrrom-21','link'),
 ('b2000000-0000-4000-8000-000000000003','b1000000-0000-4000-8000-000000000001','Private fixture list','https://amazon.de/hz/wishlist/ls/ACLFIXTURE3?tag=duhrrom-21','private'),
 ('b2000000-0000-4000-8000-000000000004','b1000000-0000-4000-8000-000000000002','Link profile list','https://amazon.de/hz/wishlist/ls/ACLFIXTURE4?tag=duhrrom-21','directory'),
 ('b2000000-0000-4000-8000-000000000005','b1000000-0000-4000-8000-000000000003','Private profile list','https://amazon.de/hz/wishlist/ls/ACLFIXTURE5?tag=duhrrom-21','directory');
insert into public.wishlist_imported_entries(id,list_key,display_name,wishlist_url,migrated_to_directory)
values
 ('b1000000-0000-4000-8000-000000000003','ACLARCHIVE','Archived fixture','https://amazon.de/hz/wishlist/ls/ACLARCHIVE?tag=duhrrom-21',true),
 ('b3000000-0000-4000-8000-000000000001','ACLIMPORT','Imported fixture','https://amazon.de/hz/wishlist/ls/ACLIMPORT?tag=duhrrom-21',false);
insert into public.wishlist_imported_entries(id,list_key,display_name,wishlist_url,source_url,migrated_to_directory)
 values ('b1000000-0000-4000-8000-000000000001','ACLPUBLICPROVENANCE','Public provenance','https://amazon.de/hz/wishlist/ls/ACLPUBLICPROVENANCE?tag=duhrrom-21','https://example.invalid/provenance',true);

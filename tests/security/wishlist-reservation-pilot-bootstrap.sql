-- Only for the disposable wishlist_profiles_test database after existing directory CI.
alter table auth.users add column email_confirmed_at timestamptz,
 add column is_anonymous boolean default false, add column deleted_at timestamptz;
insert into auth.users(id,email_confirmed_at,is_anonymous,deleted_at)
select ('c9300000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,
 case when n=7 then null else now() end, n=6, case when n=8 then now() else null end
from generate_series(1,12) n;
-- 1 recipient (also has Premium), 2 paying organizer, 3/4 invited guest,
-- 5 uninvolved registered guest, 6 anonymous, 7 unverified, 8 deleted.
insert into public.wishlist_directory_profiles(id,owner_id,kind,display_name,country,first_name,last_name,visibility,managed_by_finder)
values('c9310000-0000-4000-8000-000000000001','c9300000-0000-4000-8000-000000000001','person','Gift Recipient','DE','Gift','Recipient','directory',false);
insert into public.wishlist_directory_lists(id,profile_id,name,url,visibility)
select ('c9320000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,
 'c9310000-0000-4000-8000-000000000001','Synthetic list '||n,
 'https://amazon.de/hz/wishlist/ls/GIFTFIXTURE'||n||'?tag=duhrrom-21',
 case n when 2 then 'private' when 3 then 'link' else 'directory' end
from generate_series(1,4) n;

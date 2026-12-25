-- Deleting an account must also delete its tool data. Until now these rows had no link to the account.
-- NOT VALID: existing rows are neither checked nor changed. New rows and future account deletions are covered.
set local lock_timeout = '3s';
alter table public.user_data drop constraint if exists user_data_user_id_fkey;
alter table public.user_data add constraint user_data_user_id_fkey
 foreign key (user_id) references auth.users(id) on delete cascade not valid;
alter table public.moving_transport_events drop constraint if exists moving_transport_events_owner_id_fkey;
alter table public.moving_transport_events add constraint moving_transport_events_owner_id_fkey
 foreign key (owner_id) references auth.users(id) on delete cascade not valid;

-- Run after bootstrap and migration; disposable database only.
\set ON_ERROR_STOP on
begin;
do $$ begin
 if (select count(*) from public.user_data)<>3 then raise exception 'migration must not change existing rows'; end if;
 delete from auth.users where id='a0000000-0000-4000-8000-000000000001';
 if exists(select 1 from public.user_data where user_id='a0000000-0000-4000-8000-000000000001') then raise exception 'tool data survives account deletion'; end if;
 if exists(select 1 from public.moving_transport_events where owner_id='a0000000-0000-4000-8000-000000000001') then raise exception 'transport events survive account deletion'; end if;
 if (select count(*) from public.user_data)<>2 or (select count(*) from public.moving_transport_events)<>1 then raise exception 'other accounts must stay untouched'; end if;
 begin insert into public.user_data(user_id,tool,data) values('a0000000-0000-4000-8000-000000000001','autokosten','{}'); raise exception 'deleted account can still write';
 exception when foreign_key_violation then null; end;
 update public.user_data set data='{"a":1}' where user_id='a0000000-0000-4000-8000-000000000009';
end $$;
rollback;
\echo account deletion: ok

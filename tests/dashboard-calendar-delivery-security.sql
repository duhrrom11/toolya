\set ON_ERROR_STOP on
create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;
create schema auth;
create table auth.users(id uuid primary key);
insert into auth.users values ('11111111-1111-4111-8111-111111111111'),('22222222-2222-4222-8222-222222222222');
\ir ../supabase/migrations/20261130180000_dashboard_calendar_delivery.sql
\ir ../supabase/migrations/20261130190000_dashboard_calendar_source_consent.sql
create table public.dashboard_reminders(id uuid primary key,user_id uuid not null,due_at timestamptz not null,completed boolean not null default false,deleted_at timestamptz);
grant select on public.dashboard_reminders to service_role;
\ir ../supabase/migrations/20261130200000_dashboard_push_queue.sql
\ir ../supabase/migrations/20261130201000_dashboard_push_discovery.sql
\ir ../supabase/migrations/20261201190000_dashboard_push_monitor.sql
\ir ../supabase/migrations/20261201200000_dashboard_push_monitor_reliability.sql
\ir ../supabase/migrations/20261201203000_dashboard_push_monitor_atomic.sql
begin;
do $$
declare t text; r text;
begin
 foreach t in array array['dashboard_calendar_feeds','dashboard_push_subscriptions','dashboard_push_deliveries','dashboard_push_queue','dashboard_push_scan_state'] loop
  if not (select relrowsecurity from pg_class where oid=('public.'||t)::regclass) then raise exception 'missing RLS %',t;end if;
  foreach r in array array['anon','authenticated'] loop
   if has_table_privilege(r,'public.'||t,'SELECT,INSERT,UPDATE,DELETE') then raise exception 'unexpected access % %',r,t;end if;
  end loop;
 end loop;
end $$;
set local role service_role;
insert into public.dashboard_calendar_feeds(user_id,token_hash) values ('11111111-1111-4111-8111-111111111111',repeat('a',64)),('22222222-2222-4222-8222-222222222222',repeat('b',64));
do $$begin
 if exists(select from public.dashboard_calendar_feeds where cardinality(sources)<>0) then raise exception 'default consent not empty';end if;
 begin
 update public.dashboard_calendar_feeds set sources=array['estate'];
 raise exception 'estate consent accepted';
 exception when check_violation then null;end;
end$$;
update public.dashboard_calendar_feeds set token_hash=repeat('c',64) where user_id='11111111-1111-4111-8111-111111111111';
do $$begin
 if exists(select from public.dashboard_calendar_feeds where token_hash=repeat('a',64)) then raise exception 'old token remains';end if;
 if not exists(select from public.dashboard_calendar_feeds where token_hash=repeat('b',64)) then raise exception 'other owner removed';end if;
end$$;
delete from public.dashboard_calendar_feeds where user_id='11111111-1111-4111-8111-111111111111';
insert into public.dashboard_push_subscriptions(id,user_id,endpoint,keys) values ('33333333-3333-4333-8333-333333333333','11111111-1111-4111-8111-111111111111','https://fcm.googleapis.com/fcm/send/fixture','{}');
do $$begin
 if exists(select from public.dashboard_push_subscriptions where cardinality(sources)<>0) then raise exception 'push default consent not empty';end if;
 begin
 update public.dashboard_push_subscriptions set sources=array['estate'];
 raise exception 'estate push accepted';
 exception when check_violation then null;end;
end$$;
insert into public.dashboard_push_deliveries(subscription_id,reminder_id,due_at) values ('33333333-3333-4333-8333-333333333333','44444444-4444-4444-8444-444444444444','2026-11-30T12:00:00Z');
do $$begin
 begin
 insert into public.dashboard_push_deliveries(subscription_id,reminder_id,due_at) values ('33333333-3333-4333-8333-333333333333','44444444-4444-4444-8444-444444444444','2026-11-30T12:00:00Z');
 raise exception 'duplicate accepted';
 exception when unique_violation then null;end;
end$$;

reset role;
do $$begin
 if has_function_privilege('authenticated','public.dashboard_push_claim(integer)','EXECUTE') or has_function_privilege('anon','public.dashboard_push_enqueue_own(uuid)','EXECUTE') then raise exception 'queue RPC exposed';end if;
end$$;
insert into public.dashboard_reminders(id,user_id,due_at)
select gen_random_uuid(),'11111111-1111-4111-8111-111111111111',now()-interval '1 minute' from generate_series(1,250);
insert into public.dashboard_reminders(id,user_id,due_at) values(gen_random_uuid(),'22222222-2222-4222-8222-222222222222',now()-interval '1 minute');
set local role service_role;
do $$declare n integer; j public.dashboard_push_queue; begin
 if public.dashboard_push_enqueue_own('33333333-3333-4333-8333-333333333333')<>200 then raise exception 'first batch wrong';end if;
 if public.dashboard_push_enqueue_own('33333333-3333-4333-8333-333333333333')<>50 then raise exception 'second batch wrong';end if;
 if public.dashboard_push_enqueue_own('33333333-3333-4333-8333-333333333333')<>0 then raise exception 'duplicate enqueue';end if;
 select count(*) into n from public.dashboard_push_claim(100);if n<>50 then raise exception 'claim limit wrong';end if;
 select count(*) into n from public.dashboard_push_claim(50);if n<>50 then raise exception 'second claim wrong';end if;
 select * into j from public.dashboard_push_queue where state='leased' limit 1;
 if public.dashboard_push_finish(j.id,gen_random_uuid(),'sent') then raise exception 'foreign lease accepted';end if;
 if not public.dashboard_push_finish(j.id,j.lease_token,'retry') then raise exception 'retry failed';end if;
 if not exists(select from public.dashboard_push_queue where id=j.id and state='pending' and available_at>now()) then raise exception 'retry delay missing';end if;
 if public.dashboard_push_enqueue_connected('33333333-3333-4333-8333-333333333333','22222222-2222-4222-8222-222222222222',array['wishes'],'[]')<>0 then raise exception 'wrong owner accepted';end if;
 if not public.dashboard_push_advance_cursor(null,'33333333-3333-4333-8333-333333333333') or public.dashboard_push_advance_cursor(null,null) then raise exception 'cursor CAS wrong';end if;
end$$;

delete from public.dashboard_push_subscriptions where id='33333333-3333-4333-8333-333333333333';
do $$begin if exists(select from public.dashboard_push_deliveries) then raise exception 'delivery rows not removed';end if;end$$;
-- Atomic monitoring, cooldown, and role boundaries, inside the isolated transaction.
reset role;
do $monitor_test$begin
 if has_function_privilege('anon','public.dashboard_push_monitor_record(integer,integer,integer,integer,integer,integer,integer,boolean)','EXECUTE') or has_function_privilege('authenticated','public.dashboard_push_monitor_enqueue(text)','EXECUTE') then raise exception 'monitor RPC exposed';end if;
end$monitor_test$;
set local role service_role;
do $monitor_test$declare event uuid; n bigint; begin
 perform public.dashboard_push_monitor_record(503,60000,0,1,0,0,0,false);
 select event_id into event from public.dashboard_push_monitor_alerts where kind='slow_dispatch' and pending;
 if event is null then raise exception 'atomic alarm missing';end if;
 perform public.dashboard_push_monitor_record(503,60000,0,1,0,0,0,false);
 if not exists(select 1 from public.dashboard_push_monitor_alerts where kind='slow_dispatch' and event_id=event and pending) then raise exception 'alarm identity changed';end if;
 perform public.dashboard_push_monitor_record(503,0,0,1,0,0,0,false);
 if not exists(select 1 from public.dashboard_push_monitor_alerts where kind='three_failed_runs' and pending) then raise exception 'three failures alarm missing';end if;
 select count(*) into n from public.dashboard_push_monitor_runs;
 begin
  perform public.dashboard_push_monitor_record(200,-1,0,0,0,0,0,false);
  raise exception 'invalid observation accepted';
 exception when check_violation then null;end;
 if (select count(*) from public.dashboard_push_monitor_runs)<>n then raise exception 'failed observation persisted';end if;
end$monitor_test$;
reset role;
-- Force a queue write failure, prove observation rolls back with it.
alter table public.dashboard_push_monitor_alerts add constraint fixture_reject_slow check(kind<>'slow_dispatch') not valid;
delete from public.dashboard_push_monitor_alerts where kind='slow_dispatch';
set local role service_role;
do $monitor_test$declare n bigint;begin
 select count(*) into n from public.dashboard_push_monitor_runs;
 begin
  perform public.dashboard_push_monitor_record(200,60000,0,0,0,0,0,true);
  raise exception 'forced enqueue error not raised';
 exception when check_violation then null;end;
 if (select count(*) from public.dashboard_push_monitor_runs)<>n then raise exception 'observation survived failed enqueue';end if;
end$monitor_test$;
reset role;
rollback;

\ir dashboard-kofi-security.sql

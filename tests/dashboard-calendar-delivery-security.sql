\set ON_ERROR_STOP on
create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;
create schema auth;
create table auth.users(id uuid primary key);
insert into auth.users values ('11111111-1111-4111-8111-111111111111'),('22222222-2222-4222-8222-222222222222');
\ir ../supabase/migrations/20261130180000_dashboard_calendar_delivery.sql
\ir ../supabase/migrations/20261130190000_dashboard_calendar_source_consent.sql
begin;
do $$
declare t text; r text;
begin
 foreach t in array array['dashboard_calendar_feeds','dashboard_push_subscriptions','dashboard_push_deliveries'] loop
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
delete from public.dashboard_push_subscriptions where id='33333333-3333-4333-8333-333333333333';
do $$begin if exists(select from public.dashboard_push_deliveries) then raise exception 'delivery rows not removed';end if;end$$;
rollback;

begin;
create table public.dashboard_push_scan_state (singleton boolean primary key default true check(singleton),cursor uuid);
insert into public.dashboard_push_scan_state(singleton) values(true);
alter table public.dashboard_push_scan_state enable row level security;
revoke all on public.dashboard_push_scan_state from public,anon,authenticated;
grant select,update on public.dashboard_push_scan_state to service_role;
create function public.dashboard_push_scan_cursor() returns uuid language sql security invoker set search_path='' as $$
 select cursor from public.dashboard_push_scan_state where singleton;
$$;
create function public.dashboard_push_advance_cursor(p_expected uuid,p_next uuid) returns boolean language plpgsql security invoker set search_path='' as $$
begin
 update public.dashboard_push_scan_state set cursor=p_next where singleton and cursor is not distinct from p_expected;
 return found;
end$$;
create function public.dashboard_push_enqueue_own(p_subscription uuid) returns integer language plpgsql security invoker set search_path='' as $$
declare n integer;
begin
 insert into public.dashboard_push_queue(subscription_id,event_id,due_at,source_kind)
 select s.id,r.id,r.due_at,'own' from public.dashboard_push_subscriptions s join public.dashboard_reminders r on r.user_id=s.user_id
 where s.id=p_subscription and not r.completed and r.deleted_at is null and r.due_at>now()-interval '24 hours' and r.due_at<=now()
 and not exists(select 1 from public.dashboard_push_queue q where q.subscription_id=s.id and q.event_id=r.id and q.due_at=r.due_at)
 and not exists(select 1 from public.dashboard_push_deliveries d where d.subscription_id=s.id and d.reminder_id=r.id and d.due_at=r.due_at)
 order by r.due_at,r.id limit 200 on conflict do nothing;
 get diagnostics n=row_count;return n;
end$$;
create function public.dashboard_push_enqueue_connected(p_subscription uuid,p_owner uuid,p_sources text[],p_events jsonb) returns integer language plpgsql security invoker set search_path='' as $$
declare n integer;
begin
 if jsonb_typeof(p_events) is distinct from 'array' or jsonb_array_length(p_events)>100 then raise exception 'invalid batch';end if;
 insert into public.dashboard_push_queue(subscription_id,event_id,due_at,source_kind)
 select s.id,e.event_id,e.due_at,'connected'
 from public.dashboard_push_subscriptions s cross join jsonb_to_recordset(p_events) as e(event_id uuid,due_at timestamptz)
 where s.id=p_subscription and s.user_id=p_owner and s.sources=p_sources and cardinality(s.sources)>0
 and e.due_at>now()-interval '24 hours' and e.due_at<=now()
 and not exists(select 1 from public.dashboard_push_deliveries d where d.subscription_id=s.id and d.reminder_id=e.event_id and d.due_at=e.due_at)
 on conflict do nothing;
 get diagnostics n=row_count;return n;
end$$;
revoke all on function public.dashboard_push_scan_cursor(),public.dashboard_push_advance_cursor(uuid,uuid),public.dashboard_push_enqueue_own(uuid),public.dashboard_push_enqueue_connected(uuid,uuid,text[],jsonb) from public,anon,authenticated;
grant execute on function public.dashboard_push_scan_cursor(),public.dashboard_push_advance_cursor(uuid,uuid),public.dashboard_push_enqueue_own(uuid),public.dashboard_push_enqueue_connected(uuid,uuid,text[],jsonb) to service_role;
commit;

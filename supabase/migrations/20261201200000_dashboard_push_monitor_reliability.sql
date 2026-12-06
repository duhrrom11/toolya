begin;
alter table public.dashboard_push_monitor_alerts alter column last_sent_at drop not null;
alter table public.dashboard_push_monitor_alerts drop constraint dashboard_push_monitor_alerts_kind_check;
alter table public.dashboard_push_monitor_alerts add constraint dashboard_push_monitor_alerts_kind_check check(kind in ('three_failed_runs','overdue_pending','stalled_scan','slow_dispatch','missing_dispatch'));
alter table public.dashboard_push_monitor_alerts add column pending boolean not null default false, add column next_attempt_at timestamptz not null default now(), add column lease_token uuid, add column lease_until timestamptz, add column event_id uuid not null default gen_random_uuid(), add column attempts integer not null default 0;
create function public.dashboard_push_monitor_enqueue(p_kind text) returns void language sql security invoker set search_path='' as $$
 insert into public.dashboard_push_monitor_alerts(kind,pending) values(p_kind,true)
 on conflict(kind) do update set pending=true,next_attempt_at=now(),event_id=gen_random_uuid(),attempts=0
 where not dashboard_push_monitor_alerts.pending and (dashboard_push_monitor_alerts.last_sent_at is null or dashboard_push_monitor_alerts.last_sent_at<=now()-interval '15 minutes');
$$;
create function public.dashboard_push_monitor_claim() returns table(kind text,event_id uuid,lease_token uuid) language sql security invoker set search_path='' as $$
 with ready as (select a.kind from public.dashboard_push_monitor_alerts a where a.pending and a.next_attempt_at<=now() and (a.lease_until is null or a.lease_until<=now()) order by a.next_attempt_at,a.kind limit 5 for update skip locked)
 update public.dashboard_push_monitor_alerts a set lease_token=gen_random_uuid(),lease_until=now()+interval '1 minute',attempts=least(a.attempts+1,10) from ready where a.kind=ready.kind returning a.kind,a.event_id,a.lease_token;
$$;
create function public.dashboard_push_monitor_finish(p_kind text,p_token uuid,p_ok boolean) returns boolean language plpgsql security invoker set search_path='' as $$
begin
 update public.dashboard_push_monitor_alerts set pending=not p_ok,last_sent_at=case when p_ok then now() else last_sent_at end,next_attempt_at=now()+make_interval(secs=>least(900,30*(1<<attempts))),lease_token=null,lease_until=null where kind=p_kind and lease_token=p_token and lease_until>now();
 return found;
end $$;
create function public.dashboard_push_monitor_watchdog() returns boolean language plpgsql security invoker set search_path='' as $$
declare missing boolean;
begin
 select not exists(select 1 from public.dashboard_push_monitor_runs where observed_at>now()-interval '5 minutes') into missing;
 if missing then perform public.dashboard_push_monitor_enqueue('missing_dispatch'); end if;
 delete from public.dashboard_push_monitor_runs where observed_at<now()-interval '7 days';
 return missing;
end $$;
revoke all on function public.dashboard_push_monitor_reserve(text) from service_role;
revoke all on function public.dashboard_push_monitor_enqueue(text),public.dashboard_push_monitor_claim(),public.dashboard_push_monitor_finish(text,uuid,boolean),public.dashboard_push_monitor_watchdog() from public,anon,authenticated;
grant execute on function public.dashboard_push_monitor_enqueue(text),public.dashboard_push_monitor_claim(),public.dashboard_push_monitor_finish(text,uuid,boolean),public.dashboard_push_monitor_watchdog() to service_role;
commit;

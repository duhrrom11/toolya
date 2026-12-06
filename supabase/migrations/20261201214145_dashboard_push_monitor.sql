-- Inactive until approved deployment; no scheduler or external recipient configured.
begin;
create table public.dashboard_push_monitor_runs (
 id bigint generated always as identity primary key,
 observed_at timestamptz not null default now(),
 http_status integer not null check(http_status in (200,503)),
 elapsed_ms integer not null check(elapsed_ms>=0),
 sent integer not null check(sent>=0),
 failed integer not null check(failed>=0),
 retry integer not null check(retry>=0),
 queued integer not null check(queued>=0),
 claimed integer not null check(claimed>=0),
 oldest_pending_seconds integer not null check(oldest_pending_seconds>=0),
 scan_advanced boolean not null
);
create index dashboard_push_monitor_runs_time on public.dashboard_push_monitor_runs(observed_at desc,id desc);
create table public.dashboard_push_monitor_alerts (
 kind text primary key check(kind in ('three_failed_runs','overdue_pending','stalled_scan','slow_dispatch')),
 last_sent_at timestamptz not null
);
alter table public.dashboard_push_monitor_runs enable row level security;
alter table public.dashboard_push_monitor_alerts enable row level security;
revoke all on public.dashboard_push_monitor_runs,public.dashboard_push_monitor_alerts from public,anon,authenticated;
grant select,insert,delete on public.dashboard_push_monitor_runs to service_role;
grant select,insert,update on public.dashboard_push_monitor_alerts to service_role;
revoke all on sequence public.dashboard_push_monitor_runs_id_seq from public,anon,authenticated;
grant usage,select on sequence public.dashboard_push_monitor_runs_id_seq to service_role;
create function public.dashboard_push_monitor_record(p_status integer,p_ms integer,p_sent integer,p_failed integer,p_retry integer,p_queued integer,p_claimed integer,p_scan_advanced boolean)
returns text[] language plpgsql security invoker set search_path='' as $$
declare age_seconds integer; kinds text[]:='{}'; failures integer; samples integer; stalled boolean;
begin
 select coalesce(greatest(0,extract(epoch from now()-min(due_at)))::integer,0) into age_seconds from public.dashboard_push_queue where state='pending';
 insert into public.dashboard_push_monitor_runs(http_status,elapsed_ms,sent,failed,retry,queued,claimed,oldest_pending_seconds,scan_advanced)
 values(p_status,p_ms,p_sent,p_failed,p_retry,p_queued,p_claimed,age_seconds,p_scan_advanced);
 delete from public.dashboard_push_monitor_runs where observed_at<now()-interval '7 days';
 select count(*) filter(where http_status<>200) into failures from (select http_status from public.dashboard_push_monitor_runs order by id desc limit 3) t;
 select count(*),coalesce(bool_and(not scan_advanced),false) into samples,stalled from (select scan_advanced from public.dashboard_push_monitor_runs order by id desc limit 15) t;
 if failures=3 then kinds:=array_append(kinds,'three_failed_runs'); end if;
 if age_seconds>900 then kinds:=array_append(kinds,'overdue_pending'); end if;
 if samples=15 and stalled and exists(select 1 from public.dashboard_push_subscriptions) then kinds:=array_append(kinds,'stalled_scan');end if;
 if p_ms>=60000 then kinds:=array_append(kinds,'slow_dispatch');end if;
 return kinds;
end $$;
create function public.dashboard_push_monitor_reserve(p_kind text)
returns boolean language plpgsql security invoker set search_path='' as $$
declare n integer;
begin
 insert into public.dashboard_push_monitor_alerts(kind,last_sent_at) values(p_kind,now())
 on conflict(kind) do update set last_sent_at=excluded.last_sent_at where dashboard_push_monitor_alerts.last_sent_at<now()-interval '15 minutes';
 get diagnostics n=row_count;return n=1;
end $$;
revoke all on function public.dashboard_push_monitor_record(integer,integer,integer,integer,integer,integer,integer,boolean),public.dashboard_push_monitor_reserve(text) from public,anon,authenticated;
grant execute on function public.dashboard_push_monitor_record(integer,integer,integer,integer,integer,integer,integer,boolean),public.dashboard_push_monitor_reserve(text) to service_role;
commit;

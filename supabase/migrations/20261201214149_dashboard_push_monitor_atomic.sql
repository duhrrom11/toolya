-- Record aggregate observations and enqueue alarms in the same transaction.
begin;
create or replace function public.dashboard_push_monitor_record(p_status integer,p_ms integer,p_sent integer,p_failed integer,p_retry integer,p_queued integer,p_claimed integer,p_scan_advanced boolean)
returns text[] language plpgsql security invoker set search_path='' as $$
declare age_seconds integer; kinds text[]:='{}'; failures integer; samples integer; stalled boolean; kind text;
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
 foreach kind in array kinds loop
  perform public.dashboard_push_monitor_enqueue(kind);
 end loop;
 return kinds;
end $$;
commit;

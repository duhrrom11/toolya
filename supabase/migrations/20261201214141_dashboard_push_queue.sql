-- Isolated release candidate only; no scheduler or production activation.
begin;
create table public.dashboard_push_queue (
 id bigint generated always as identity primary key,
 subscription_id uuid not null references public.dashboard_push_subscriptions(id) on delete cascade,
 event_id uuid not null,
 due_at timestamptz not null,
 source_kind text not null check(source_kind in ('own','connected')),
 state text not null default 'pending' check(state in ('pending','leased','sent','dead')),
 attempts integer not null default 0 check(attempts between 0 and 5),
 available_at timestamptz not null default now(),
 lease_until timestamptz,
 lease_token uuid,
 finished_at timestamptz,
 unique(subscription_id,event_id,due_at)
);
create index dashboard_push_queue_ready on public.dashboard_push_queue(available_at,id) where state='pending';
create index dashboard_push_queue_lease on public.dashboard_push_queue(lease_until,id) where state='leased';
create index dashboard_push_queue_cleanup on public.dashboard_push_queue(finished_at,id) where state in ('sent','dead');
alter table public.dashboard_push_queue enable row level security;
revoke all on public.dashboard_push_queue from public,anon,authenticated;
grant select,insert,update,delete on public.dashboard_push_queue to service_role;
grant usage,select on sequence public.dashboard_push_queue_id_seq to service_role;
create or replace function public.dashboard_push_claim(p_limit integer default 20)
returns setof public.dashboard_push_queue
language sql security invoker set search_path='' as $$
 with ready as (
  select q.id from public.dashboard_push_queue q
  where q.state='pending' and q.available_at<=now() and q.due_at>now()-interval '24 hours' and q.due_at<=now() and q.attempts<5
  order by q.available_at,q.id limit greatest(1,least(coalesce(p_limit,20),50)) for update skip locked
 )
 update public.dashboard_push_queue q set state='leased',attempts=q.attempts+1,lease_token=gen_random_uuid(),lease_until=now()+interval '10 minutes'
 from ready where q.id=ready.id returning q.*;
$$;
-- Retry only explicit provider rejection (429). Unknown outcome / expired lease
-- is terminal: a lost response must not produce a duplicate notification.
create or replace function public.dashboard_push_finish(p_id bigint,p_token uuid,p_outcome text)
returns boolean language plpgsql security invoker set search_path='' as $$
begin
 if p_outcome not in ('sent','retry','dead') then raise exception 'invalid outcome';end if;
 update public.dashboard_push_queue set
 state=case when p_outcome='retry' and attempts<5 and due_at>now()-interval '23 hours' then 'pending' when p_outcome='sent' then 'sent' else 'dead' end,
 available_at=now()+make_interval(secs=>least(3600,60*(1<<attempts))),
 finished_at=case when p_outcome='retry' and attempts<5 and due_at>now()-interval '23 hours' then null else now() end,
 lease_token=null,lease_until=null
 where id=p_id and state='leased' and lease_token=p_token and lease_until>now();
 return found;
end;
$$;
create or replace function public.dashboard_push_cleanup()
returns integer language plpgsql security invoker set search_path='' as $$
declare n integer;
begin
 with expired as (select id from public.dashboard_push_queue where (state='leased' and lease_until<=now()) or (state='pending' and due_at<=now()-interval '24 hours') order by id limit 1000 for update skip locked)
 update public.dashboard_push_queue q set state='dead',finished_at=now(),lease_until=null,lease_token=null from expired where q.id=expired.id;
 with old as (select id from public.dashboard_push_queue where state in ('sent','dead') and finished_at<now()-interval '7 days' order by id limit 1000 for update skip locked)
 delete from public.dashboard_push_queue q using old where q.id=old.id;
 get diagnostics n=row_count;
 return n;
end;
$$;
revoke all on function public.dashboard_push_claim(integer),public.dashboard_push_finish(bigint,uuid,text),public.dashboard_push_cleanup() from public,anon,authenticated;
grant execute on function public.dashboard_push_claim(integer),public.dashboard_push_finish(bigint,uuid,text),public.dashboard_push_cleanup() to service_role;
commit;

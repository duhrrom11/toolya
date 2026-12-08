begin;
set local lock_timeout='4s';
-- Private queue: only the dedicated Edge handler may claim and finish work.
create table public.wishlist_snapshot_jobs(
 lease_id uuid primary key default gen_random_uuid(),
 candidate_id uuid not null references public.wishlist_discovery_candidates(id) on delete cascade,
 run_key text not null check(run_key ~ '^[0-9]{1,24}:[0-9]{1,8}$'),
 fingerprint text not null,
 created_at timestamptz not null default now(),
 expires_at timestamptz not null default (now()+interval '15 minutes'),
 state text not null default 'claimed' check(state in ('claimed','saved','failed','skipped'))
);
create index wishlist_snapshot_jobs_candidate on public.wishlist_snapshot_jobs(candidate_id,created_at desc);
create index wishlist_snapshot_jobs_daily on public.wishlist_snapshot_jobs(created_at);
alter table public.wishlist_snapshot_jobs enable row level security;
revoke all on public.wishlist_snapshot_jobs from public,anon,authenticated;
grant select,insert,update on public.wishlist_snapshot_jobs to service_role;

-- An explicitly removed image must not reappear via the automatic queue.
create table public.wishlist_snapshot_optouts(
 candidate_id uuid primary key references public.wishlist_discovery_candidates(id) on delete cascade
);
alter table public.wishlist_snapshot_optouts enable row level security;
revoke all on public.wishlist_snapshot_optouts from public,anon,authenticated;
grant select,insert on public.wishlist_snapshot_optouts to service_role;

create function public.wishlist_snapshot_remove_and_opt_out(p_id uuid)
returns void language plpgsql security invoker set search_path='' as $$
begin
 perform pg_advisory_xact_lock(77171118);
 insert into public.wishlist_snapshot_optouts(candidate_id) values(p_id) on conflict do nothing;
 delete from public.wishlist_finder_snapshots where candidate_id=p_id;
end $$;

create function public.wishlist_snapshot_claim(p_run text)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare c public.wishlist_discovery_candidates%rowtype; lease uuid;
begin
 if p_run is null or p_run !~ '^[0-9]{1,24}:[0-9]{1,8}$' then raise exception 'Invalid run';end if;
 perform pg_advisory_xact_lock(77171118);
 -- Count claims, not successes: retries and concurrent runs consume the same quota.
 if (select count(*) from public.wishlist_snapshot_jobs where created_at >= (date_trunc('day',now() at time zone 'UTC') at time zone 'UTC'))>=5
 or (select count(*) from public.wishlist_snapshot_jobs where run_key=p_run)>=5
 or (select coalesce(sum(octet_length(image_data)),0) from public.wishlist_finder_snapshots)>32*1024*1024-270000
 then return null;end if;
 select * into c from public.wishlist_discovery_candidates d
 where d.status='new'
 and not exists(select 1 from public.wishlist_finder_snapshots s where s.candidate_id=d.id)
 and not exists(select 1 from public.wishlist_snapshot_optouts o where o.candidate_id=d.id)
 and not exists(select 1 from public.wishlist_snapshot_jobs j where j.candidate_id=d.id and (j.state='saved' or j.created_at>now()-interval '7 days'))
 and (select count(*) from public.wishlist_snapshot_jobs j where j.candidate_id=d.id)<3
 order by d.found_at,d.id limit 1 for update;
 if not found then return null;end if;
 insert into public.wishlist_snapshot_jobs(candidate_id,run_key,fingerprint) values(c.id,p_run,md5(to_jsonb(c)::text)) returning lease_id into lease;
 return jsonb_build_object('lease',lease,'id',c.id,'name',c.name,'source_url',c.source_url,'wishlist_url',c.wishlist_url,'finder_details',c.finder_details,'finder_review',c.finder_review);
end $$;

create function public.wishlist_snapshot_finish(p_run text,p_lease uuid,p_kind text,p_url text,p_image text)
returns text language plpgsql security invoker set search_path='' as $$
declare job public.wishlist_snapshot_jobs%rowtype; c public.wishlist_discovery_candidates%rowtype; inserted uuid;
begin
 perform pg_advisory_xact_lock(77171118);
 select * into job from public.wishlist_snapshot_jobs where lease_id=p_lease and run_key=p_run and state='claimed' and expires_at>now() for update;
 if not found then return 'invalid';end if;
 if p_image is null then update public.wishlist_snapshot_jobs set state='failed' where lease_id=p_lease;return 'failed';end if;
 select * into c from public.wishlist_discovery_candidates where id=job.candidate_id and status='new' for update;
 if not found or md5(to_jsonb(c)::text)<>job.fingerprint
 or exists(select 1 from public.wishlist_snapshot_optouts where candidate_id=job.candidate_id)
 or (select coalesce(sum(octet_length(image_data)),0) from public.wishlist_finder_snapshots)+octet_length(p_image)>32*1024*1024
 then update public.wishlist_snapshot_jobs set state='skipped' where lease_id=p_lease;return 'skipped';end if;
 insert into public.wishlist_finder_snapshots(candidate_id,source_kind,source_url,image_data,public_approved,review_mode,published_profile_id)
 values(c.id,p_kind,p_url,p_image,false,'automated',null)
 on conflict(candidate_id) do nothing returning candidate_id into inserted;
 update public.wishlist_snapshot_jobs set state=case when inserted is null then 'skipped' else 'saved' end where lease_id=p_lease;
 return case when inserted is null then 'skipped' else 'saved' end;
end $$;

revoke all on function public.wishlist_snapshot_claim(text),public.wishlist_snapshot_finish(text,uuid,text,text,text),public.wishlist_snapshot_remove_and_opt_out(uuid) from public,anon,authenticated;
grant execute on function public.wishlist_snapshot_claim(text),public.wishlist_snapshot_finish(text,uuid,text,text,text),public.wishlist_snapshot_remove_and_opt_out(uuid) to service_role;
commit;

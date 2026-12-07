set local lock_timeout = '4s';
-- Guided search remains private. Public directory views and grants are unchanged.
alter table public.wishlist_discovery_candidates
 add column finder_details jsonb not null default '{}'::jsonb,
 add column finder_review jsonb not null default '{}'::jsonb;

create table public.wishlist_finder_runs (
 id uuid primary key default gen_random_uuid(),
 actor_id uuid not null,
 filters jsonb not null,
 state jsonb not null,
 profile_id uuid,
 status text not null default 'active' check (status in ('active','complete')),
 created_at timestamptz not null default now(),
 lease_id uuid,
 lease_until timestamptz not null default '-infinity'
);

create table public.wishlist_finder_presets (
 id uuid primary key default gen_random_uuid(),
 actor_id uuid not null,
 name text not null check (length(name) between 1 and 80),
 filters jsonb not null,
 updated_at timestamptz not null default now()
);

create table public.wishlist_finder_source_preferences (
 actor_id uuid not null,
 hostname text not null check (length(hostname) between 1 and 253),
 primary key (actor_id, hostname)
);

create index wishlist_finder_runs_actor_recent on public.wishlist_finder_runs(actor_id, created_at desc);
create index wishlist_finder_runs_completed_profile on public.wishlist_finder_runs(actor_id, profile_id, created_at desc)
 where status='complete';

alter table public.wishlist_finder_runs enable row level security;
alter table public.wishlist_finder_presets enable row level security;
alter table public.wishlist_finder_source_preferences enable row level security;
revoke all on public.wishlist_finder_runs, public.wishlist_finder_presets, public.wishlist_finder_source_preferences from public, anon, authenticated;
grant select,insert,update,delete on public.wishlist_finder_runs, public.wishlist_finder_presets, public.wishlist_finder_source_preferences to service_role;

-- A repeated finding may refresh evidence. It never replaces a reviewed name, country or image.
create function public.wishlist_finder_record(p_candidate jsonb, p_details jsonb)
returns uuid language plpgsql security invoker set search_path='' as $$
declare candidate_id uuid;
begin
 insert into public.wishlist_discovery_candidates (list_key,name,type,wishlist_url,source_url,country,finder_details)
 values (p_candidate->>'list_key',p_candidate->>'name',p_candidate->>'type',p_candidate->>'wishlist_url',
  p_candidate->>'source_url',coalesce(p_candidate->>'country',''),p_details)
 on conflict (list_key) do update set finder_details=excluded.finder_details
 returning id into candidate_id;
 return candidate_id;
end $$;
revoke all on function public.wishlist_finder_record(jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.wishlist_finder_record(jsonb,jsonb) to service_role;

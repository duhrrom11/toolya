-- Branch-only migration. Apply only after isolated security review.
begin;
create table public.dashboard_calendar_feeds (
 user_id uuid primary key references auth.users(id) on delete cascade,
 token_hash text not null unique check (token_hash ~ '^[a-f0-9]{64}$'),
 created_at timestamptz not null default now()
);
create table public.dashboard_push_subscriptions (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 endpoint text not null unique check (length(endpoint)<=2048),
 keys jsonb not null check (jsonb_typeof(keys)='object'),
 locale text not null default 'de' check (locale in ('de','en')),
 created_at timestamptz not null default now()
);
create index dashboard_push_owner_idx on public.dashboard_push_subscriptions(user_id);
create table public.dashboard_push_deliveries (
 subscription_id uuid not null references public.dashboard_push_subscriptions(id) on delete cascade,
 reminder_id uuid not null,
 due_at timestamptz not null,
 claimed_at timestamptz not null default now(),
 primary key(subscription_id,reminder_id,due_at)
);
alter table public.dashboard_calendar_feeds enable row level security;
alter table public.dashboard_push_subscriptions enable row level security;
alter table public.dashboard_push_deliveries enable row level security;
revoke all on public.dashboard_calendar_feeds,public.dashboard_push_subscriptions,public.dashboard_push_deliveries from public,anon,authenticated;
grant select,insert,update,delete on public.dashboard_calendar_feeds,public.dashboard_push_subscriptions,public.dashboard_push_deliveries to service_role;
commit;

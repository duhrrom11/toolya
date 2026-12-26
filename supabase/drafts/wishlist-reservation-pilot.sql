-- Development candidate only; NOT a Supabase migration or an exposed API.
-- Executed exclusively in disposable CI against the directory and pass migrations.
-- A room coordinates manually entered gift positions, not Amazon inventory.
begin;
create role toolya_reservation_executor nologin noinherit nosuperuser nocreatedb nocreaterole noreplication nobypassrls;
-- PG16+ CREATEROLE grants the creator ADMIN, not automatic SET/INHERIT.
-- Only the existing trusted migration owner may administer the pilot owner role.
-- Inherit ownership for subsequent migration/fixture ACL and maintenance; never
-- grant membership to a client, API login or any authenticated user role.
grant toolya_reservation_executor to current_user with inherit true, set true;
create schema toolya_reservation_pilot;
revoke all on schema toolya_reservation_pilot from public,anon,authenticated,service_role;

create table toolya_reservation_pilot.rooms (
 id uuid primary key default gen_random_uuid(),
 list_id uuid not null references public.wishlist_directory_lists(id) on delete cascade,
 source_key text not null,
 organizer uuid not null references auth.users(id) on delete cascade,
 expires_at timestamptz not null default (now()+interval '30 days')
);
create index reservation_rooms_organizer on toolya_reservation_pilot.rooms(organizer);
create index reservation_rooms_source on toolya_reservation_pilot.rooms(list_id);
create table toolya_reservation_pilot.members (
 room_id uuid not null references toolya_reservation_pilot.rooms(id) on delete cascade,
 account uuid not null references auth.users(id) on delete cascade,
 primary key(room_id,account)
);
create index reservation_members_account on toolya_reservation_pilot.members(account);
create table toolya_reservation_pilot.items (
 id uuid primary key default gen_random_uuid(),
 room_id uuid not null references toolya_reservation_pilot.rooms(id) on delete cascade,
 position smallint not null check(position between 1 and 30),
 label text not null check(length(btrim(label)) between 1 and 120),
 unique(room_id,position),
 unique(room_id,id)
);
-- One active reservation per position: the unique key arbitrates concurrent claims.
create table toolya_reservation_pilot.reservations (
 room_id uuid not null,
 item_id uuid not null,
 account uuid not null,
 primary key(room_id,item_id),
 foreign key(room_id,item_id) references toolya_reservation_pilot.items(room_id,id) on delete cascade,
 foreign key(room_id,account) references toolya_reservation_pilot.members(room_id,account) on delete cascade
);
create table toolya_reservation_pilot.invites (
 token_hash bytea primary key,
 room_id uuid not null references toolya_reservation_pilot.rooms(id) on delete cascade,
 expires_at timestamptz not null default (now()+interval '24 hours')
);
create index reservation_invites_room on toolya_reservation_pilot.invites(room_id);
-- Fixed-window counters: one row per account and operation, no IP addresses,
-- attempted invite codes, recipient identifiers or per-request history.
create table toolya_reservation_pilot.quota (
 account uuid not null references auth.users(id) on delete cascade,
 operation text not null check(operation in ('create','invite','join','search','reserve')),
 started timestamptz not null,
 attempts integer not null check(attempts between 1 and 60),
 primary key(account,operation)
);
alter table toolya_reservation_pilot.quota enable row level security;
alter table toolya_reservation_pilot.rooms enable row level security;
alter table toolya_reservation_pilot.members enable row level security;
alter table toolya_reservation_pilot.items enable row level security;
alter table toolya_reservation_pilot.reservations enable row level security;
alter table toolya_reservation_pilot.invites enable row level security;
revoke all on all tables in schema toolya_reservation_pilot from public,anon,authenticated,service_role;

-- Internal functions have no client grants. Every external function independently
-- validates the verified account from auth.uid(), never an account supplied by a caller.
create function toolya_reservation_pilot.actor()
returns uuid language sql stable security definer set search_path='' as $$
 select u.id from auth.users u join auth.sessions s on s.user_id=u.id
 where u.id=auth.uid() and u.email_confirmed_at is not null
 and u.deleted_at is null and not coalesce(u.is_anonymous,false)
 and s.id=case when (auth.jwt()->>'session_id') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
   then (auth.jwt()->>'session_id')::uuid else null end
 and (s.not_after is null or s.not_after>now())
$$;
-- A revoked/missing/foreign session cannot be confused with a valid Basic
-- account that has no eligible lists. PostgREST validates JWT signature/expiry.
create function toolya_reservation_pilot.session_valid()
returns boolean language sql stable security definer set search_path='' as $$
 select toolya_reservation_pilot.actor() is not null
$$;

-- Atomic per-account fixed window, including concurrent sessions of one account.
-- Return false without growing the counter at the limit. No caller-supplied
-- threshold or time; self-service deletion, leave and release remain unthrottled.
create function toolya_reservation_pilot.consume(p_actor uuid,p_operation text)
returns boolean language plpgsql security invoker set search_path='' as $$
declare stamp timestamptz:=clock_timestamp(); duration interval; cap integer; accepted boolean;
begin
 if p_actor is null then return false;end if;
 case p_operation
 when 'create' then cap:=12;duration:=interval '10 minutes';
 when 'invite' then cap:=20;duration:=interval '10 minutes';
 when 'join' then cap:=12;duration:=interval '5 minutes';
 when 'search' then cap:=30;duration:=interval '1 minute';
 when 'reserve' then cap:=60;duration:=interval '1 minute';
 else return false;
 end case;
 insert into toolya_reservation_pilot.quota as q(account,operation,started,attempts)
 values(p_actor,p_operation,stamp,1)
 on conflict(account,operation) do update set
 started=case when q.started+duration<=stamp then stamp else q.started end,
 attempts=case when q.started+duration<=stamp then 1 else q.attempts+1 end
 where q.started+duration<=stamp or q.attempts<cap
 returning true into accepted;
 -- PostgREST only: distinguish an exhausted caller-owned quota without
 -- disclosing the target, remaining attempts or expiry. Direct SQL still
 -- returns false. Transaction-local status does not affect the next request.
 if not coalesce(accepted,false) then
  perform set_config('response.status','429',true);
 end if;
 return coalesce(accepted,false);
end $$;

create function toolya_reservation_pilot.source_key(p_list uuid,p_actor uuid)
returns text language plpgsql security definer set search_path='' as $$
declare k text;
begin
 -- Require a current public, personally owned list. Hold visibility stable for
 -- this transaction. Imported and link-only lists are deliberately excluded.
 -- A source edit (including hide/re-publish) must not resurrect stale rooms.
 select public.wishlist_link_key(l.url)||'|'||p.owner_id::text||'|'||
 extract(epoch from l.updated_at)::text||'|'||extract(epoch from p.updated_at)::text into k
 from public.wishlist_directory_lists l join public.wishlist_directory_profiles p on p.id=l.profile_id
 where l.id=p_list and l.visibility='directory' and p.visibility='directory'
 and p.kind='person' and not p.managed_by_finder and p.owner_id is not null and p.owner_id<>p_actor
 for share of l,p;
 return k;
end $$;
-- Bounded discovery of already public, personally owned lists only.
-- The trusted helper verifies the current actor/pass rather than accepting a user ID.
-- Actual creation still locks and validates the selected source independently.
create function toolya_reservation_pilot.find_eligible_lists(p_query text)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare a uuid:=toolya_reservation_pilot.actor(); q text:=btrim(p_query);
begin
 if a is null or not coalesce((public.toolya_my_pass()->>'active')::boolean,false)
 or q is null or length(q)>120 or q ~ '[[:cntrl:]]' then return null;end if;
 return (select coalesce(jsonb_agg(jsonb_build_object('id',id,'label',label) order by label,id),'[]'::jsonb)
 from (select l.id,btrim(l.name) as label
 from public.wishlist_directory_lists l join public.wishlist_directory_profiles p on p.id=l.profile_id
 where l.visibility='directory' and p.visibility='directory'
 and p.kind='person' and not p.managed_by_finder and p.owner_id is not null and p.owner_id<>a
 and public.wishlist_link_key(l.url) is not null
 and length(btrim(l.name)) between 1 and 120 and l.name !~ '[[:cntrl:]]'
 and strpos(lower(l.name),lower(q))>0
 order by btrim(l.name),l.id limit 100) choices);
end $$;

create function toolya_reservation_pilot.eligible_lists(p_query text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare a uuid:=toolya_reservation_pilot.actor();
begin
 if a is null or not coalesce((public.toolya_my_pass()->>'active')::boolean,false)
 or not toolya_reservation_pilot.consume(a,'search') then return null;end if;
 return toolya_reservation_pilot.find_eligible_lists(p_query);
end $$;
create function toolya_reservation_pilot.lock_room(p_room uuid,p_actor uuid,p_member boolean,p_open boolean)
returns boolean language plpgsql security invoker set search_path='' as $$
declare r toolya_reservation_pilot.rooms%rowtype;
begin
 if p_actor is null or p_room is null then return false; end if;
 if p_member and not exists(select 1 from toolya_reservation_pilot.members m where m.room_id=p_room and m.account=p_actor) then return false;end if;
 select * into r from toolya_reservation_pilot.rooms where id=p_room for update;
 if not found or (p_open and r.expires_at<=clock_timestamp()) then return false;end if;
 -- A concurrent leave can remove membership while we wait for the room lock.
 if p_member and not exists(select 1 from toolya_reservation_pilot.members m where m.room_id=p_room and m.account=p_actor) then return false;end if;
 if toolya_reservation_pilot.source_key(r.list_id,p_actor) is distinct from r.source_key then return false;end if;
 return true;
end $$;

create function toolya_reservation_pilot.create_room(p_list uuid,p_labels text[])
returns uuid language plpgsql security definer set search_path='' as $$
declare a uuid:=toolya_reservation_pilot.actor(); k text; room uuid;
begin
 if a is null or not coalesce((public.toolya_my_pass()->>'active')::boolean,false)
 or p_labels is null or array_ndims(p_labels) is distinct from 1 or cardinality(p_labels) not between 1 and 30
 or exists(select 1 from unnest(p_labels) v where v is null or length(btrim(v)) not between 1 and 120 or v ~ '[[:cntrl:]]')
 or (select count(distinct lower(regexp_replace(btrim(v),'[[:space:]]+',' ','g'))) from unnest(p_labels) v)<>cardinality(p_labels)
 then return null;end if;
 if not toolya_reservation_pilot.consume(a,'create') then return null;end if;
 -- Bound recovery size for each account, including existing memberships.
 -- All membership creation takes the same account lock before source/room locks.
 perform pg_advisory_xact_lock(hashtextextended('toolya-reservation-pilot:'||a::text,0));
 if (select count(*) from toolya_reservation_pilot.members where account=a)>=50 then return null;end if;
 k:=toolya_reservation_pilot.source_key(p_list,a);
 if k is null then return null;end if;
 -- Bounded pilot; no scheduled tasks, no new services.
 if (select count(*) from toolya_reservation_pilot.rooms where organizer=a)>=10 then return null;end if;
 insert into toolya_reservation_pilot.rooms(list_id,source_key,organizer) values(p_list,k,a) returning id into room;
 insert into toolya_reservation_pilot.members values(room,a);
 insert into toolya_reservation_pilot.items(room_id,position,label)
 select room,n,btrim(v) from unnest(p_labels) with ordinality as x(v,n);
 return room;
end $$;

create function toolya_reservation_pilot.invite(p_room uuid)
returns uuid language plpgsql security definer set search_path='' as $$
declare a uuid:=toolya_reservation_pilot.actor(); token uuid;
begin
 if not toolya_reservation_pilot.consume(a,'invite') then return null;end if;
 if not toolya_reservation_pilot.lock_room(p_room,a,true,true)
 or not exists(select 1 from toolya_reservation_pilot.rooms where id=p_room and organizer=a)
 or not coalesce((public.toolya_my_pass()->>'active')::boolean,false)
 then return null;end if;
 delete from toolya_reservation_pilot.invites where room_id=p_room and expires_at<=clock_timestamp();
 if (select count(*) from toolya_reservation_pilot.invites where room_id=p_room)>=10
 or (select count(*) from toolya_reservation_pilot.invites where room_id=p_room)
   +(select count(*) from toolya_reservation_pilot.members where room_id=p_room)>=20 then return null;end if;
 token:=gen_random_uuid();
 insert into toolya_reservation_pilot.invites(token_hash,room_id)
 values(sha256(convert_to(token::text,'UTF8')),p_room);
 return token;
end $$;
create function toolya_reservation_pilot.join_room(p_token uuid)
returns uuid language plpgsql security definer set search_path='' as $$
declare a uuid:=toolya_reservation_pilot.actor(); hashed bytea; room uuid;
begin
 if a is null or p_token is null or not toolya_reservation_pilot.consume(a,'join') then return null;end if;
 perform pg_advisory_xact_lock(hashtextextended('toolya-reservation-pilot:'||a::text,0));
 if (select count(*) from toolya_reservation_pilot.members where account=a)>=50 then return null;end if;
 hashed:=sha256(convert_to(p_token::text,'UTF8'));
 select room_id into room from toolya_reservation_pilot.invites where token_hash=hashed and expires_at>clock_timestamp();
 if not found or not toolya_reservation_pilot.lock_room(room,a,false,true) then return null;end if;
 if exists(select 1 from toolya_reservation_pilot.members where room_id=room and account=a)
 or (select count(*) from toolya_reservation_pilot.members where room_id=room)>=20 then return null;end if;
 -- Atomic one-use consumption, rechecked after room lock.
 delete from toolya_reservation_pilot.invites where token_hash=hashed and room_id=room and expires_at>clock_timestamp();
 if not found then return null;end if;
 insert into toolya_reservation_pilot.members values(room,a);
 return room;
end $$;

-- Recovery exposes only current membership, a manually entered first gift label,
-- and the caller's own organizer flag. Never expose invite digests or identities.
create function toolya_reservation_pilot.my_rooms()
returns jsonb language plpgsql security definer set search_path='' as $$
declare a uuid:=toolya_reservation_pilot.actor(); rec record; first_label text; result jsonb:='[]'::jsonb;
begin
 if a is null then return null;end if;
 for rec in select x.id,x.organizer,x.expires_at from toolya_reservation_pilot.rooms x
 join toolya_reservation_pilot.members m on m.room_id=x.id
 where m.account=a order by x.id limit 50
 loop
  if toolya_reservation_pilot.lock_room(rec.id,a,true,false) then
   select i.label into first_label from toolya_reservation_pilot.items i where i.room_id=rec.id order by i.position limit 1;
   if first_label is not null then
    result:=result||jsonb_build_array(jsonb_build_object('id',rec.id,'label',first_label,
     'open',rec.expires_at>clock_timestamp(),'organizer',rec.organizer=a));
   end if;
  end if;
 end loop;
 return result;
end $$;

-- Removing all unused codes remains possible after pass or room expiry.
-- Join and revocation serialize on the same row lock; already joined guests stay.
create function toolya_reservation_pilot.revoke_invites(p_room uuid)
returns integer language plpgsql security definer set search_path='' as $$
declare a uuid:=toolya_reservation_pilot.actor(); removed integer;
begin
 if not toolya_reservation_pilot.lock_room(p_room,a,true,false)
 or not exists(select 1 from toolya_reservation_pilot.rooms where id=p_room and organizer=a)
 then return null;end if;
 delete from toolya_reservation_pilot.invites where room_id=p_room;
 get diagnostics removed=row_count;
 return removed;
end $$;

create function toolya_reservation_pilot.status(p_room uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare a uuid:=toolya_reservation_pilot.actor();
begin
 if not toolya_reservation_pilot.lock_room(p_room,a,true,false) then return null;end if;
 return (select jsonb_build_object('open',r.expires_at>clock_timestamp(),'items',coalesce(
 (select jsonb_agg(jsonb_build_object('id',i.id,'label',i.label,'state',
 case when x.account=a then 'yours' when x.account is not null then 'taken' else 'free' end) order by i.position)
 from toolya_reservation_pilot.items i left join toolya_reservation_pilot.reservations x
 on x.room_id=i.room_id and x.item_id=i.id where i.room_id=r.id),'[]'::jsonb))
 from toolya_reservation_pilot.rooms r where r.id=p_room);
end $$;
create function toolya_reservation_pilot.reserve(p_room uuid,p_item uuid)
returns text language plpgsql security definer set search_path='' as $$
declare a uuid:=toolya_reservation_pilot.actor();
begin
 if not toolya_reservation_pilot.consume(a,'reserve') then return 'unavailable';end if;
 if not toolya_reservation_pilot.lock_room(p_room,a,true,true)
 or not exists(select 1 from toolya_reservation_pilot.items where room_id=p_room and id=p_item)
 then return 'unavailable';end if;
 insert into toolya_reservation_pilot.reservations(room_id,item_id,account) values(p_room,p_item,a)
 on conflict(room_id,item_id) do nothing;
 if found then return 'reserved';end if;
 if exists(select 1 from toolya_reservation_pilot.reservations where room_id=p_room and item_id=p_item and account=a)
 then return 'already-yours';end if;
 return 'taken';
end $$;
create function toolya_reservation_pilot.release(p_room uuid,p_item uuid)
returns text language plpgsql security definer set search_path='' as $$
declare a uuid:=toolya_reservation_pilot.actor();
begin
 -- The room lifetime prevents new claims, not cancellation of one's existing claim.
 if not toolya_reservation_pilot.lock_room(p_room,a,true,false) then return 'unavailable';end if;
 delete from toolya_reservation_pilot.reservations where room_id=p_room and item_id=p_item and account=a;
 return case when found then 'released' else 'unavailable' end;
end $$;

-- Independent privacy access: no source labels or recipient/member identities.
-- A hidden source or expired/reversed pass must not prevent self-service erasure.
create function toolya_reservation_pilot.my_privacy_rooms()
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare a uuid:=toolya_reservation_pilot.actor();
begin
 if a is null then return null;end if;
 return (select coalesce(jsonb_agg(jsonb_build_object('id',r.id,'organizer',r.organizer=a)
 order by r.id),'[]'::jsonb)
 from toolya_reservation_pilot.rooms r join toolya_reservation_pilot.members m on m.room_id=r.id
 where m.account=a);
end $$;

create function toolya_reservation_pilot.delete_room(p_room uuid)
returns boolean language plpgsql security definer set search_path='' as $$
declare a uuid:=toolya_reservation_pilot.actor();
begin
 if a is null or p_room is null then return null;end if;
 -- Locks and deletes only a room owned by this verified caller. Foreign keys
 -- cascade only to private children; never delete the public source or account.
 delete from toolya_reservation_pilot.rooms where id=p_room and organizer=a;
 return case when found then true else null end;
end $$;

create function toolya_reservation_pilot.leave_room(p_room uuid)
returns boolean language plpgsql security definer set search_path='' as $$
declare a uuid:=toolya_reservation_pilot.actor();
begin
 if a is null or p_room is null then return null;end if;
 -- Serialize with invitation, claim and deletion; never allow organizer to leave
 -- an orphaned room. No source or Premium check for this privacy action.
 if not exists(select 1 from toolya_reservation_pilot.members where room_id=p_room and account=a) then return null;end if;
 perform 1 from toolya_reservation_pilot.rooms where id=p_room and organizer<>a for update;
 if not found then return null;end if;
 delete from toolya_reservation_pilot.members where room_id=p_room and account=a;
 return case when found then true else null end;
end $$;

-- Candidate retention rule (not scheduled or approved for production):
-- expired codes can be erased immediately; rooms get a 30-day grace after expiry.
-- Trusted maintenance only, bounded batches, no caller-supplied cutoff.
create function toolya_reservation_pilot.purge_expired()
returns jsonb language plpgsql security invoker set search_path='' as $$
declare room_count integer; token_count integer;
begin
 delete from toolya_reservation_pilot.rooms where id in
 (select id from toolya_reservation_pilot.rooms where expires_at<=clock_timestamp()-interval '30 days'
 order by expires_at,id limit 100 for update skip locked);
 get diagnostics room_count=row_count;
 delete from toolya_reservation_pilot.invites where token_hash in
 (select token_hash from toolya_reservation_pilot.invites where expires_at<=clock_timestamp()
 order by expires_at,token_hash limit 100 for update skip locked);
 get diagnostics token_count=row_count;
 -- Counters older than a day cannot still enforce any window. Bounded and
 -- no new scheduler; account deletion cascades regardless of maintenance.
 delete from toolya_reservation_pilot.quota where (account,operation) in
 (select account,operation from toolya_reservation_pilot.quota
 where started<=clock_timestamp()-interval '1 day' order by started,account,operation
 limit 100 for update skip locked);
 return jsonb_build_object('rooms',room_count,'expiredInvites',token_count);
end $$;

-- Private schema, no public wrappers, no table grants or API configuration.
-- The main definer role owns only these pilot tables/functions, not the database.
-- The narrow privileged read helpers remain with the trusted migration owner;
-- only the no-login executor may invoke them. Source row locks are acquired by
-- that helper; the executor has no new directory or auth table privileges.
grant usage,create on schema toolya_reservation_pilot to toolya_reservation_executor;
alter table toolya_reservation_pilot.quota owner to toolya_reservation_executor;
alter table toolya_reservation_pilot.rooms owner to toolya_reservation_executor;
alter table toolya_reservation_pilot.members owner to toolya_reservation_executor;
alter table toolya_reservation_pilot.items owner to toolya_reservation_executor;
alter table toolya_reservation_pilot.reservations owner to toolya_reservation_executor;
alter table toolya_reservation_pilot.invites owner to toolya_reservation_executor;
alter function toolya_reservation_pilot.consume(uuid,text) owner to toolya_reservation_executor;
alter function toolya_reservation_pilot.session_valid() owner to toolya_reservation_executor;
alter function toolya_reservation_pilot.lock_room(uuid,uuid,boolean,boolean) owner to toolya_reservation_executor;
alter function toolya_reservation_pilot.create_room(uuid,text[]) owner to toolya_reservation_executor;
alter function toolya_reservation_pilot.invite(uuid) owner to toolya_reservation_executor;
alter function toolya_reservation_pilot.join_room(uuid) owner to toolya_reservation_executor;
alter function toolya_reservation_pilot.my_rooms() owner to toolya_reservation_executor;
alter function toolya_reservation_pilot.revoke_invites(uuid) owner to toolya_reservation_executor;
alter function toolya_reservation_pilot.status(uuid) owner to toolya_reservation_executor;
alter function toolya_reservation_pilot.reserve(uuid,uuid) owner to toolya_reservation_executor;
alter function toolya_reservation_pilot.release(uuid,uuid) owner to toolya_reservation_executor;
alter function toolya_reservation_pilot.eligible_lists(text) owner to toolya_reservation_executor;
alter function toolya_reservation_pilot.my_privacy_rooms() owner to toolya_reservation_executor;
alter function toolya_reservation_pilot.delete_room(uuid) owner to toolya_reservation_executor;
alter function toolya_reservation_pilot.leave_room(uuid) owner to toolya_reservation_executor;
revoke create on schema toolya_reservation_pilot from toolya_reservation_executor;
grant usage on schema public to toolya_reservation_executor;
grant execute on function public.toolya_my_pass() to toolya_reservation_executor;
-- Explicit function grants allow role-based tests only in the temporary database.
revoke all on all functions in schema toolya_reservation_pilot from public,anon,authenticated,service_role;
grant execute on function toolya_reservation_pilot.actor(),toolya_reservation_pilot.source_key(uuid,uuid),
 toolya_reservation_pilot.find_eligible_lists(text) to toolya_reservation_executor;
grant usage on schema toolya_reservation_pilot to authenticated;
grant execute on function toolya_reservation_pilot.create_room(uuid,text[]),
 toolya_reservation_pilot.invite(uuid),toolya_reservation_pilot.join_room(uuid),
 toolya_reservation_pilot.status(uuid),toolya_reservation_pilot.reserve(uuid,uuid),
 toolya_reservation_pilot.release(uuid,uuid),toolya_reservation_pilot.my_rooms(),
 toolya_reservation_pilot.revoke_invites(uuid),toolya_reservation_pilot.eligible_lists(text),
 toolya_reservation_pilot.my_privacy_rooms(),toolya_reservation_pilot.delete_room(uuid),
 toolya_reservation_pilot.leave_room(uuid),toolya_reservation_pilot.session_valid() to authenticated;
commit;

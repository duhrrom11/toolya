-- Development candidate only; NOT a Supabase migration or an exposed API.
-- Executed exclusively in disposable CI against the directory and pass migrations.
-- A room coordinates manually entered gift positions, not Amazon inventory.
begin;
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
alter table toolya_reservation_pilot.rooms enable row level security;
alter table toolya_reservation_pilot.members enable row level security;
alter table toolya_reservation_pilot.items enable row level security;
alter table toolya_reservation_pilot.reservations enable row level security;
alter table toolya_reservation_pilot.invites enable row level security;
revoke all on all tables in schema toolya_reservation_pilot from public,anon,authenticated,service_role;

-- Internal functions have no client grants. Every external function independently
-- validates the verified account from auth.uid(), never an account supplied by a caller.
create function toolya_reservation_pilot.actor()
returns uuid language sql stable security invoker set search_path='' as $$
 select id from auth.users where id=auth.uid() and email_confirmed_at is not null
 and deleted_at is null and not coalesce(is_anonymous,false)
$$;
create function toolya_reservation_pilot.source_key(p_list uuid,p_actor uuid)
returns text language plpgsql security invoker set search_path='' as $$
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
create function toolya_reservation_pilot.lock_room(p_room uuid,p_actor uuid,p_member boolean,p_open boolean)
returns boolean language plpgsql security invoker set search_path='' as $$
declare r toolya_reservation_pilot.rooms%rowtype;
begin
 if p_actor is null or p_room is null then return false; end if;
 if p_member and not exists(select 1 from toolya_reservation_pilot.members m where m.room_id=p_room and m.account=p_actor) then return false;end if;
 select * into r from toolya_reservation_pilot.rooms where id=p_room for update;
 if not found or (p_open and r.expires_at<=clock_timestamp()) then return false;end if;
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
 k:=toolya_reservation_pilot.source_key(p_list,a);
 if k is null then return null;end if;
 -- Bounded pilot; no scheduled tasks, no new services.
 perform pg_advisory_xact_lock(hashtextextended('toolya-reservation-pilot:'||a::text,0));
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
 if a is null or p_token is null then return null;end if;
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

-- Private schema, no public wrappers, no table grants or API configuration.
-- Explicit function grants allow role-based tests only in the temporary database.
revoke all on all functions in schema toolya_reservation_pilot from public,anon,authenticated,service_role;
grant usage on schema toolya_reservation_pilot to authenticated;
grant execute on function toolya_reservation_pilot.create_room(uuid,text[]),
 toolya_reservation_pilot.invite(uuid),toolya_reservation_pilot.join_room(uuid),
 toolya_reservation_pilot.status(uuid),toolya_reservation_pilot.reserve(uuid,uuid),
 toolya_reservation_pilot.release(uuid,uuid) to authenticated;
commit;

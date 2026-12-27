\set ON_ERROR_STOP on
-- Executed after the real Premium migration and the draft schema in disposable CI only.
insert into public.toolya_kofi_payments(message_id,paid_at,payment_type,amount,currency)
values ('gift-pilot-owner',now()-interval '1 day','Shop Order',5,'EUR'),
 ('gift-pilot-organizer',now()-interval '1 day','Shop Order',5,'EUR');
insert into public.toolya_pass_orders(message_id,purchase,proof,months,account,claimed_at)
values ('gift-pilot-owner',repeat('1',64),repeat('2',64),1,'c9300000-0000-4000-8000-000000000001',now()),
 ('gift-pilot-organizer',repeat('3',64),repeat('4',64),1,'c9300000-0000-4000-8000-000000000002',now());
do $$
declare tab text;
begin
 foreach tab in array array['rooms','members','items','invites','reservations','quota'] loop
  if has_table_privilege('authenticated','toolya_reservation_pilot.'||tab,'SELECT,INSERT,UPDATE,DELETE')
  or has_table_privilege('anon','toolya_reservation_pilot.'||tab,'SELECT,INSERT,UPDATE,DELETE')
  or has_table_privilege('service_role','toolya_reservation_pilot.'||tab,'SELECT,INSERT,UPDATE,DELETE')
  or not exists(select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace
  where n.nspname='toolya_reservation_pilot' and c.relname=tab and c.relrowsecurity)
  then raise exception 'Direct table access or missing RLS: %',tab;end if;
 end loop;
 if has_schema_privilege('anon','toolya_reservation_pilot','USAGE')
 or has_function_privilege('anon','toolya_reservation_pilot.status(uuid)','EXECUTE')
 or has_function_privilege('authenticated','toolya_reservation_pilot.actor()','EXECUTE')
 or has_function_privilege('authenticated','toolya_reservation_pilot.source_key(uuid,uuid)','EXECUTE')
 or has_function_privilege('authenticated','toolya_reservation_pilot.lock_room(uuid,uuid,boolean,boolean)','EXECUTE')
 or exists(select 1 from pg_proc f join pg_namespace n on n.oid=f.pronamespace
 where n.nspname='public' and f.proname like 'toolya_reservation_pilot%')
 then raise exception 'Private API exposed';end if;
end $$;

set role authenticated;
do $$
declare
 owner_id uuid:='c9300000-0000-4000-8000-000000000001';
 organizer uuid:='c9300000-0000-4000-8000-000000000002';
 guest_a uuid:='c9300000-0000-4000-8000-000000000003';
 guest_b uuid:='c9300000-0000-4000-8000-000000000004';
 outsider uuid:='c9300000-0000-4000-8000-000000000005';
 list_id uuid:='c9320000-0000-4000-8000-000000000001';
 room uuid; other_room uuid; token_a uuid; token_b uuid; spare uuid; gift uuid; other_gift uuid; state jsonb; blocked uuid;
begin
 perform set_config('request.jwt.claim.sub',owner_id::text,false);
 if toolya_reservation_pilot.create_room(list_id,array['Toy']) is not null then raise exception 'Recipient created own group';end if;
 perform set_config('request.jwt.claim.sub',guest_a::text,false);
 if toolya_reservation_pilot.create_room(list_id,array['Toy']) is not null then raise exception 'Basic user created paid group';end if;
 perform set_config('request.jwt.claim.sub',organizer::text,false);
 if toolya_reservation_pilot.create_room('c9320000-0000-4000-8000-000000000002',array['Toy']) is not null
 or toolya_reservation_pilot.create_room('c9320000-0000-4000-8000-000000000003',array['Toy']) is not null
 or toolya_reservation_pilot.create_room(list_id,array['Toy',' toy ']) is not null
 or toolya_reservation_pilot.create_room(list_id,array[' ']) is not null
 or toolya_reservation_pilot.create_room(list_id,array[null::text]) is not null
 or toolya_reservation_pilot.create_room(list_id,array(select 'Gift '||i from generate_series(1,31) i)) is not null
 then raise exception 'Invalid room accepted';end if;
 room:=toolya_reservation_pilot.create_room(list_id,array['Toy','Book','Race gift']);
 other_room:=toolya_reservation_pilot.create_room('c9320000-0000-4000-8000-000000000004',array['Other list']);
 if room is null or other_room is null then raise exception 'Verified organizer unable to create';end if;
 state:=toolya_reservation_pilot.status(room);
 gift:=(state->'items'->0->>'id')::uuid;
 other_gift:=(toolya_reservation_pilot.status(other_room)->'items'->0->>'id')::uuid;
 if gift is null or other_gift is null or state->'items'->0->>'state' is distinct from 'free'
 or toolya_reservation_pilot.reserve(room,other_gift)<>'unavailable'
 then raise exception 'Cross-room item accepted';end if;
 token_a:=toolya_reservation_pilot.invite(room);token_b:=toolya_reservation_pilot.invite(room);
 spare:=toolya_reservation_pilot.invite(room);
 perform set_config('toolya.reservation.fixture.spare',spare::text,false);
 if token_a is null or token_b is null or spare is null or token_a=token_b then raise exception 'Invalid invitations';end if;
 foreach blocked in array array[owner_id,'c9300000-0000-4000-8000-000000000006'::uuid,'c9300000-0000-4000-8000-000000000007'::uuid,'c9300000-0000-4000-8000-000000000008'::uuid] loop
  perform set_config('request.jwt.claim.sub',blocked::text,false);
  if toolya_reservation_pilot.join_room(token_a) is not null or toolya_reservation_pilot.status(room) is not null
  or toolya_reservation_pilot.reserve(room,gift)<>'unavailable' or toolya_reservation_pilot.release(room,gift)<>'unavailable'
  then raise exception 'Recipient/invalid account gained access';end if;
 end loop;
 perform set_config('request.jwt.claim.sub',outsider::text,false);
 if toolya_reservation_pilot.status(room) is not null or toolya_reservation_pilot.invite(room) is not null
 or toolya_reservation_pilot.reserve(room,gift)<>'unavailable' or toolya_reservation_pilot.join_room(gen_random_uuid()) is not null
 then raise exception 'Uninvited account accessed group';end if;
 perform set_config('request.jwt.claim.sub',guest_a::text,false);
 if toolya_reservation_pilot.join_room(token_a) is distinct from room
 or toolya_reservation_pilot.invite(room) is not null
 or toolya_reservation_pilot.reserve(room,gift)<>'reserved'
 or toolya_reservation_pilot.reserve(room,gift)<>'already-yours' then raise exception 'Guest A flow failed';end if;
 if toolya_reservation_pilot.status(room)->'items'->0->>'state' is distinct from 'yours' then raise exception 'Own reservation not shown';end if;
 perform set_config('request.jwt.claim.sub',guest_b::text,false);
 if toolya_reservation_pilot.join_room(token_a) is not null or toolya_reservation_pilot.join_room(token_b) is distinct from room
 or toolya_reservation_pilot.reserve(room,gift)<>'taken' or toolya_reservation_pilot.release(room,gift)<>'unavailable'
 then raise exception 'Token replay or foreign cancellation';end if;
 state:=toolya_reservation_pilot.status(room);
 if state->'items'->0->>'state' is distinct from 'taken' or state::text~'c9300000|account|organizer|invite|token|source_key'
 then raise exception 'Reservation owner leaked';end if;
 perform set_config('request.jwt.claim.sub',guest_a::text,false);
 if toolya_reservation_pilot.release(room,gift)<>'released' or toolya_reservation_pilot.release(room,gift)<>'unavailable' then raise exception 'Cancellation failed';end if;
 perform set_config('request.jwt.claim.sub',guest_b::text,false);
 if toolya_reservation_pilot.reserve(room,gift)<>'reserved' then raise exception 'Released item did not become available';end if;
 perform set_config('request.jwt.claim.sub',owner_id::text,false);
 if toolya_reservation_pilot.status(room) is not null then raise exception 'Recipient sees reserved gift';end if;
 perform set_config('request.jwt.claim.sub',organizer::text,false);
 if toolya_reservation_pilot.reserve(other_room,other_gift)<>'reserved' then raise exception 'Organizer reservation failed';end if;
 -- Leave the third item open for the two real concurrent transactions.
end $$;
reset role;

-- Verify the token at rest is a digest, and test expiry and privacy transitions.
do $$
declare room uuid; other_room uuid; item uuid;
begin
 select r.id into strict room from toolya_reservation_pilot.rooms r where list_id='c9320000-0000-4000-8000-000000000001';
 select r.id into strict other_room from toolya_reservation_pilot.rooms r where list_id='c9320000-0000-4000-8000-000000000004';
 if (select count(*) from toolya_reservation_pilot.invites where room_id=room)<>1 or
 exists(select 1 from toolya_reservation_pilot.invites where octet_length(token_hash)<>32)
 then raise exception 'Unexpected invite retention';end if;
 select id into strict item from toolya_reservation_pilot.items where room_id=other_room;
 -- Expire the invitation; original token is not stored, so no recovery possible.
 update toolya_reservation_pilot.invites set expires_at=now()-interval '1 minute' where room_id=room;
 perform set_config('request.jwt.claim.sub','c9300000-0000-4000-8000-000000000005',false);
 if toolya_reservation_pilot.join_room(current_setting('toolya.reservation.fixture.spare')::uuid) is not null
 then raise exception 'Expired invitation accepted';end if;
 -- Revoke organiser pass, and preserve existing room and guest rights.
 update public.toolya_pass_orders set reversed_at=now(),reversal_ref='fixture-refund' where message_id='gift-pilot-organizer';
 perform set_config('request.jwt.claim.sub','c9300000-0000-4000-8000-000000000002',false);
 if toolya_reservation_pilot.invite(room) is not null or toolya_reservation_pilot.create_room('c9320000-0000-4000-8000-000000000001',array['No new room']) is not null
 then raise exception 'Revoked entitlement accepted';end if;
 -- Existing gift room data is retained. Close the other room as a controlled clock fixture.
 update toolya_reservation_pilot.rooms set expires_at=now()-interval '1 second' where id=other_room;
 if toolya_reservation_pilot.reserve(other_room,item)<>'unavailable' or toolya_reservation_pilot.status(other_room)->>'open' is distinct from 'false'
 then raise exception 'Expired room allows reservation';end if;
 if toolya_reservation_pilot.release(other_room,item)<>'released' then raise exception 'Cannot cancel after room expires';end if;
 perform set_config('request.jwt.claim.sub','c9300000-0000-4000-8000-000000000003',false);
 if toolya_reservation_pilot.status(room) is null then raise exception 'Previously shared room lost after pass revocation';end if;
 -- The other room is now closed. Source visibility and identity changes
 -- invalidate it permanently; never resurrect a stale plan after re-publication.
 perform set_config('request.jwt.claim.sub','c9300000-0000-4000-8000-000000000002',false);
 update public.wishlist_directory_lists set visibility='private' where id='c9320000-0000-4000-8000-000000000004';
 if toolya_reservation_pilot.status(other_room) is not null
 or toolya_reservation_pilot.reserve(other_room,item)<>'unavailable'
 then raise exception 'Private source still accessible';end if;
 update public.wishlist_directory_lists set visibility='directory',url='https://amazon.de/hz/wishlist/ls/DIFFERENTGIFT?tag=duhrrom-21' where id='c9320000-0000-4000-8000-000000000004';
 if toolya_reservation_pilot.status(other_room) is not null then raise exception 'Changed source still accessible';end if;
 update public.wishlist_directory_lists set url='https://amazon.de/hz/wishlist/ls/GIFTFIXTURE4?tag=duhrrom-21' where id='c9320000-0000-4000-8000-000000000004';
 if toolya_reservation_pilot.status(other_room) is not null then raise exception 'Stale group resurrected';end if;
 delete from public.wishlist_directory_lists where id='c9320000-0000-4000-8000-000000000004';
 if exists(select 1 from toolya_reservation_pilot.rooms where id=other_room) then raise exception 'Deleted source retained private group';end if;
end $$;
\echo WISHLIST_RESERVATION_PILOT_SERIAL_PASS

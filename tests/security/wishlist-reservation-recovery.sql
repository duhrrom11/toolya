-- After the real HTTP fixture. Dedicated SQL checks of database-only transitions.
\set ON_ERROR_STOP on
do $$
declare room uuid; other uuid; token uuid; cleaned jsonb; actor uuid:='c9300000-0000-4000-8000-000000000009';
begin
 perform set_config('request.jwt.claim.sub',actor::text,false);
 select r.id into strict room from toolya_reservation_pilot.rooms r
 join toolya_reservation_pilot.items i on i.room_id=r.id
 where r.organizer=actor and i.label='HTTP recovery gift';
 token:=toolya_reservation_api.invite(room);
 if token is null then raise exception 'Missing invite for refund test';end if;
 update public.toolya_pass_orders set reversed_at=now(),reversal_ref='fixture-rest-refund' where message_id='gift-pilot-rest-organizer';
 if toolya_reservation_api.invite(room) is not null or toolya_reservation_api.revoke_invites(room) is distinct from 1
 or jsonb_array_length(toolya_reservation_api.my_rooms()) is distinct from 2
 then raise exception 'Refund prevented safe recovery/revocation or allowed new invitations';end if;
 perform set_config('request.jwt.claim.sub','c9300000-0000-4000-8000-000000000004',false);
 if toolya_reservation_api.join_room(token) is not null then raise exception 'Revoked token still usable';end if;
 perform set_config('request.jwt.claim.sub',actor::text,false);
 update toolya_reservation_pilot.rooms set expires_at=now()-interval '1 second' where id=room;
 if not exists(select 1 from jsonb_array_elements(toolya_reservation_api.my_rooms()) r where (r->>'id')::uuid=room and r->>'open'='false')
 then raise exception 'Closed group lost or marked open in recovery';end if;
 update public.wishlist_directory_lists set visibility='private' where id='c9320000-0000-4000-8000-000000000001';
 if toolya_reservation_api.my_rooms() is distinct from '[]'::jsonb or toolya_reservation_api.status(room) is not null
 then raise exception 'Source withdrawal leaked group recovery';end if;
 -- The source is hidden and Premium is revoked: only the minimal privacy
 -- projection is available; participants may still erase their own membership.
 if jsonb_array_length(toolya_reservation_api.my_privacy_rooms()) is distinct from 2
 or exists(select 1 from jsonb_array_elements(toolya_reservation_api.my_privacy_rooms()) x where x ? 'label' or x ? 'account')
 or toolya_reservation_api.eligible_lists('Synthetic list') is not null
 then raise exception 'Privacy access leaked source details or depended on Premium';end if;
 perform set_config('request.jwt.claim.sub','c9300000-0000-4000-8000-000000000010',false);
 if not exists(select 1 from jsonb_array_elements(toolya_reservation_api.my_privacy_rooms()) x where (x->>'id')::uuid=room and x->>'organizer'='false')
 then raise exception 'Guest privacy recovery missing after source withdrawal';end if;
 if toolya_reservation_api.delete_room(room) is not null
 then raise exception 'Guest got organizer deletion authority';end if;
 -- Use a separate SQL statement after a volatile write RPC. An outer SELECT
 -- containing both a function call and EXISTS can retain its pre-write snapshot.
 if toolya_reservation_api.leave_room(room) is distinct from true
 then raise exception 'Guest leave RPC rejected after withdrawal';end if;
 if exists(select 1 from toolya_reservation_pilot.members where room_id=room and account='c9300000-0000-4000-8000-000000000010')
 or exists(select 1 from toolya_reservation_pilot.reservations where room_id=room and account='c9300000-0000-4000-8000-000000000010')
 then raise exception 'Guest erasure left membership/reservation rows';end if;
 perform set_config('request.jwt.claim.sub',actor::text,false);
 select id into strict other from toolya_reservation_pilot.rooms where organizer=actor and id<>room;
 if toolya_reservation_api.delete_room(room) is distinct from true
 then raise exception 'Organizer deletion rejected after withdrawal';end if;
 if exists(select 1 from toolya_reservation_pilot.rooms where id=room)
 or exists(select 1 from toolya_reservation_pilot.members where room_id=room)
 or exists(select 1 from toolya_reservation_pilot.items where room_id=room)
 or exists(select 1 from toolya_reservation_pilot.reservations where room_id=room)
 or exists(select 1 from toolya_reservation_pilot.invites where room_id=room)
 or not exists(select 1 from toolya_reservation_pilot.rooms where id=other)
 then raise exception 'Organizer erasure failed or touched another room';end if;
 update public.wishlist_directory_lists set visibility='directory' where id='c9320000-0000-4000-8000-000000000001';
 if toolya_reservation_api.my_rooms() is distinct from '[]'::jsonb
 then raise exception 'Source re-publication resurrected recovery';end if;
 -- Maintenance is private and unscheduled. A recently expired room is retained;
 -- a room past the proposed grace period is erased without changing its source.
 update toolya_reservation_pilot.rooms set expires_at=now()-interval '29 days' where id=other;
 cleaned:=toolya_reservation_pilot.purge_expired();
 if cleaned->>'rooms' is distinct from '0' or not exists(select 1 from toolya_reservation_pilot.rooms where id=other)
 then raise exception 'Retention removed a room before its grace period';end if;
 update toolya_reservation_pilot.rooms set expires_at=now()-interval '31 days' where id=other;
 cleaned:=toolya_reservation_pilot.purge_expired();
 if cleaned->>'rooms' is distinct from '1' or exists(select 1 from toolya_reservation_pilot.rooms where id=other)
 or not exists(select 1 from public.wishlist_directory_lists where id='c9320000-0000-4000-8000-000000000001')
 then raise exception 'Retention failed or removed public source';end if;
end $$;
\echo WISHLIST_RESERVATION_RECOVERY_PASS

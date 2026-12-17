-- After the real HTTP fixture. Dedicated SQL checks of database-only transitions.
\set ON_ERROR_STOP on
do $$
declare room uuid; token uuid; actor uuid:='c9300000-0000-4000-8000-000000000009';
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
 update public.wishlist_directory_lists set visibility='directory' where id='c9320000-0000-4000-8000-000000000001';
 if toolya_reservation_api.my_rooms() is distinct from '[]'::jsonb
 then raise exception 'Source re-publication resurrected recovery';end if;
end $$;
\echo WISHLIST_RESERVATION_RECOVERY_PASS

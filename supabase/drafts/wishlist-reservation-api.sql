-- Draft only. Not a migration. This dedicated, table-free facade is selected
-- as the ONLY exposed schema by the disposable PostgREST test container.
-- Never configure the production Data API to expose it before release gates.
begin;
create schema toolya_reservation_api;
revoke all on schema toolya_reservation_api from public,anon,authenticated,service_role;
create function toolya_reservation_api.create_room(p_list uuid,p_labels text[])
returns uuid language sql security invoker set search_path='' as $$
 select toolya_reservation_pilot.create_room(p_list,p_labels)
$$;
create function toolya_reservation_api.invite(p_room uuid)
returns uuid language sql security invoker set search_path='' as $$
 select toolya_reservation_pilot.invite(p_room)
$$;
create function toolya_reservation_api.join_room(p_token uuid)
returns uuid language sql security invoker set search_path='' as $$
 select toolya_reservation_pilot.join_room(p_token)
$$;
create function toolya_reservation_api.status(p_room uuid)
returns jsonb language sql security invoker set search_path='' as $$
 select toolya_reservation_pilot.status(p_room)
$$;
create function toolya_reservation_api.reserve(p_room uuid,p_item uuid)
returns text language sql security invoker set search_path='' as $$
 select toolya_reservation_pilot.reserve(p_room,p_item)
$$;
create function toolya_reservation_api.release(p_room uuid,p_item uuid)
returns text language sql security invoker set search_path='' as $$
 select toolya_reservation_pilot.release(p_room,p_item)
$$;
create function toolya_reservation_api.my_rooms()
returns jsonb language sql security invoker set search_path='' as $$
 select toolya_reservation_pilot.my_rooms()
$$;
create function toolya_reservation_api.revoke_invites(p_room uuid)
returns integer language sql security invoker set search_path='' as $$
 select toolya_reservation_pilot.revoke_invites(p_room)
$$;
create function toolya_reservation_api.eligible_lists(p_query text)
returns jsonb language sql security invoker set search_path='' as $$
 select toolya_reservation_pilot.eligible_lists(p_query)
$$;
create function toolya_reservation_api.my_privacy_rooms()
returns jsonb language sql security invoker set search_path='' as $$
 select toolya_reservation_pilot.my_privacy_rooms()
$$;
create function toolya_reservation_api.delete_room(p_room uuid)
returns boolean language sql security invoker set search_path='' as $$
 select toolya_reservation_pilot.delete_room(p_room)
$$;
create function toolya_reservation_api.leave_room(p_room uuid)
returns boolean language sql security invoker set search_path='' as $$
 select toolya_reservation_pilot.leave_room(p_room)
$$;
create function toolya_reservation_api.session_valid()
returns boolean language sql security invoker set search_path='' as $$
 select toolya_reservation_pilot.session_valid()
$$;
revoke all on all functions in schema toolya_reservation_api from public,anon,authenticated,service_role;
grant usage on schema toolya_reservation_api to authenticated;
grant execute on all functions in schema toolya_reservation_api to authenticated;
commit;

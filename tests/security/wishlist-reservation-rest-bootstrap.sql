-- Disposable DB only, after the serial and real contention checks.
\set ON_ERROR_STOP on
insert into public.toolya_kofi_payments(message_id,paid_at,payment_type,amount,currency)
values ('gift-pilot-rest-organizer',now()-interval '1 day','Shop Order',5,'EUR');
insert into public.toolya_pass_orders(message_id,purchase,proof,months,account,claimed_at)
values ('gift-pilot-rest-organizer',repeat('5',64),repeat('6',64),1,'c9300000-0000-4000-8000-000000000009',now());
do $$
begin
 if exists(select 1 from pg_roles where rolname='toolya_reservation_executor'
  and (rolcanlogin or rolsuper or rolbypassrls or rolcreaterole or rolcreatedb))
 or pg_has_role('authenticated','toolya_reservation_executor','MEMBER')
 or pg_has_role('anon','toolya_reservation_executor','MEMBER')
 or pg_has_role('service_role','toolya_reservation_executor','MEMBER')
 or pg_has_role('toolya_rest_fixture','toolya_reservation_executor','MEMBER')
 or has_table_privilege('toolya_reservation_executor','auth.sessions','SELECT,INSERT,UPDATE,DELETE')
 or has_table_privilege('toolya_reservation_executor','auth.users','SELECT,INSERT,UPDATE,DELETE')
 or has_table_privilege('toolya_reservation_executor','public.toolya_pass_orders','SELECT,INSERT,UPDATE,DELETE')
 or has_table_privilege('toolya_reservation_executor','public.wishlist_directory_lists','SELECT,INSERT,UPDATE,DELETE')
 or has_table_privilege('toolya_reservation_executor','public.wishlist_directory_profiles','SELECT,INSERT,UPDATE,DELETE')
 or has_schema_privilege('toolya_reservation_executor','toolya_reservation_pilot','CREATE')
 or has_function_privilege('authenticated','toolya_reservation_pilot.find_eligible_lists(text)','EXECUTE')
 or has_function_privilege('authenticated','toolya_reservation_pilot.consume(uuid,text)','EXECUTE')
 or has_function_privilege('authenticated','toolya_reservation_pilot.purge_expired()','EXECUTE')
 or has_function_privilege('anon','toolya_reservation_pilot.purge_expired()','EXECUTE')
 or has_function_privilege('service_role','toolya_reservation_pilot.purge_expired()','EXECUTE')
 then raise exception 'Executor has excessive authority';end if;
 if exists(select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace
  where n.nspname='toolya_reservation_api' and c.relkind in ('r','v','m','p','f'))
 or (select count(*) from pg_proc f join pg_namespace n on n.oid=f.pronamespace
  where n.nspname='toolya_reservation_api')<>13
 or exists(select 1 from pg_proc f join pg_namespace n on n.oid=f.pronamespace
  where n.nspname='toolya_reservation_api' and (f.prosecdef
  or has_function_privilege('anon',f.oid,'EXECUTE')
  or has_function_privilege('service_role',f.oid,'EXECUTE')))
 then raise exception 'Unexpected or privileged API facade';end if;
end $$;
\echo WISHLIST_RESERVATION_API_ACL_PASS

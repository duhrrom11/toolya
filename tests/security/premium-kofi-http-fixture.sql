-- Fixture-only API: SECURITY INVOKER wrappers preserve the real production
-- function ACL. Expose no finance tables and never deploy this test schema.
create schema toolya_kofi_fixture;
grant usage on schema toolya_kofi_fixture to anon,authenticated,service_role;
create function toolya_kofi_fixture.toolya_record_order(payment jsonb,pass_order jsonb)
returns void language sql as $$ select public.toolya_record_order(payment,pass_order) $$;
create function toolya_kofi_fixture.toolya_pass_code(buyer uuid,address_key text,code_key text,issue boolean)
returns boolean language sql as $$ select public.toolya_pass_code(buyer,address_key,code_key,issue) $$;
create function toolya_kofi_fixture.toolya_pass_delivery_failed(address_key text,code_key text)
returns void language sql as $$ select public.toolya_pass_delivery_failed(address_key,code_key) $$;
create function toolya_kofi_fixture.toolya_pending_pass(address_key text)
returns text language sql as $$ select public.toolya_pending_pass(address_key) $$;
create function toolya_kofi_fixture.toolya_adjust_pass(p_message text,p_action text,p_ref text)
returns boolean language sql as $$ select public.toolya_adjust_pass(p_message,p_action,p_ref) $$;
create function toolya_kofi_fixture.toolya_pass_review()
returns table(reference text,purchased timestamptz,amount numeric,currency text,state text)
language sql as $$ select * from public.toolya_pass_review() $$;
revoke all on all functions in schema toolya_kofi_fixture from public,anon,authenticated;
grant execute on all functions in schema toolya_kofi_fixture to service_role;

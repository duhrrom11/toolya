-- Development candidate only; NOT a deployed migration or API configuration.
-- Install only in a disposable Auth/PostgREST fixture until separately reviewed.
begin;
create schema toolya_premium_private;
create schema toolya_premium_api;
revoke all on schema toolya_premium_private,toolya_premium_api from public,anon,authenticated,service_role;

-- Trusted migration owner reads the Auth tables; no table access is granted
-- to application roles. The only output is the caller's own session validity.
-- The Data API validates JWT signature and expiry before invoking this RPC.
create function toolya_premium_private.session_valid()
returns boolean language sql stable security definer set search_path='' as $$
 select exists(
  select 1 from auth.users u join auth.sessions s on s.user_id=u.id
  where u.id=auth.uid() and auth.jwt()->>'role'='authenticated'
    and u.email_confirmed_at is not null and u.deleted_at is null
    and not coalesce(u.is_anonymous,false)
    and (u.banned_until is null or u.banned_until<=now())
    and s.id=case when (auth.jwt()->>'session_id') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      then (auth.jwt()->>'session_id')::uuid else null end
    and (s.not_after is null or s.not_after>now())
 )
$$;
create function toolya_premium_api.session_valid()
returns boolean language sql stable security invoker set search_path='' as $$
 select toolya_premium_private.session_valid()
$$;
-- Evaluate entitlement only for a currently valid session; existing Basic
-- flows and the existing status RPC remain unchanged.
create function toolya_premium_api.download_pass()
returns jsonb language sql stable security invoker set search_path='' as $$
 select case when toolya_premium_private.session_valid()
   then public.toolya_my_pass() else jsonb_build_object('active',false) end
$$;
revoke all on all functions in schema toolya_premium_private from public,anon,authenticated,service_role;
revoke all on all functions in schema toolya_premium_api from public,anon,authenticated,service_role;
grant usage on schema toolya_premium_private,toolya_premium_api to authenticated;
grant execute on function toolya_premium_private.session_valid() to authenticated;
grant execute on function toolya_premium_api.session_valid(),toolya_premium_api.download_pass() to authenticated;
commit;

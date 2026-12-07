create or replace function toolya_private.amazon_take_quota()
returns void
language plpgsql
security definer
set search_path to ''
as $function$
declare
  uid uuid := auth.uid();
  n integer;
begin
  if uid is null or coalesce((auth.jwt()->>'is_anonymous')::boolean,false) then
    raise exception 'Authentication required';
  end if;
  if exists (
    select 1 from auth.users
    where id = uid and lower(email) = 'info@toolya.app'
  ) then
    delete from public.toolya_amazon_previews
    where user_id = uid and created_at < now() - interval '1 day';
    return;
  end if;
  insert into toolya_private.amazon_quotas values(uid,now(),1)
  on conflict(user_id) do update set
    requests = case when amazon_quotas.window_start < now()-interval '1 hour' then 1 else amazon_quotas.requests+1 end,
    window_start = case when amazon_quotas.window_start < now()-interval '1 hour' then now() else amazon_quotas.window_start end
  returning requests into n;
  if n > 10 then raise exception 'Rate limit'; end if;
  delete from public.toolya_amazon_previews
  where user_id = uid and created_at < now()-interval '1 day';
end
$function$;
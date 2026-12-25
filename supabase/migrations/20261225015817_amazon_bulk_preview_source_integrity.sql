-- Deploy the additive amazon-scrape sourceId field before this RPC migration.
-- Older unconsumed previews must be refreshed; existing same-source mappings
-- are still acknowledged idempotently and no existing list is rewritten.
create or replace function public.toolya_amazon_bulk_import(p_preview_id uuid,p_source_id text,p_list_title text)
returns jsonb language plpgsql security definer set search_path to ''
as $$
declare uid uuid:=auth.uid(); existing uuid; outcome jsonb; source_url text;
begin
 if uid is null or coalesce((auth.jwt()->>'is_anonymous')::boolean,false) then raise exception 'Authentication required'; end if;
 if not exists(select 1 from auth.users where id=uid and lower(email)='info@toolya.app') then raise exception 'Not authorized'; end if;
 if p_source_id is null or p_source_id !~ '^[A-Z0-9]{8,40}$' then raise exception 'Invalid source'; end if;
 perform pg_advisory_xact_lock(hashtextextended(uid::text,0));
 select list_id into existing from toolya_private.amazon_bulk_sources where user_id=uid and source_id=p_source_id;
 if existing is not null then return jsonb_build_object('skipped',true,'listId',existing,'inserted',0,'existing',0); end if;
 -- The trusted scraper stores the canonical list ID in the preview payload.
 -- A consumed preview cannot alias a different source or re-use a public list.
 -- Same-source retries above remain idempotent, including on legacy rows.
 if not exists(select 1 from public.toolya_amazon_previews
    where id=p_preview_id and user_id=uid and payload->>'kind'='list'
      and payload->>'sourceId'=p_source_id and result is null for update) then
   raise exception 'Invalid preview; please reload the source list.';
 end if;
 source_url:='https://www.amazon.de/hz/wishlist/ls/'||p_source_id;
 outcome:=toolya_private.amazon_import(p_preview_id,p_list_title,'private',null);
 update public.wishlist_lists set description='Quelle: '||source_url where id=(outcome->>'listId')::uuid and user_id=uid;
 insert into toolya_private.amazon_bulk_sources(user_id,source_id,list_id) values(uid,p_source_id,(outcome->>'listId')::uuid);
 return outcome||jsonb_build_object('sourceUrl',source_url,'skipped',false);
end $$;
revoke all on function public.toolya_amazon_bulk_import(uuid,text,text) from public,anon;
grant execute on function public.toolya_amazon_bulk_import(uuid,text,text) to authenticated;

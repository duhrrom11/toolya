-- Run the original profile/product/wish/list/extras and Amazon migrations,
-- then the new RPC migration, in a disposable database before these fixtures.
begin;
insert into auth.users(id,email) values
 ('00000000-0000-4000-8000-000000000001','info@toolya.app'),
 ('00000000-0000-4000-8000-000000000002','fixture@example.invalid');
insert into public.wishlist_profiles(user_id,handle,display_name) values
 ('00000000-0000-4000-8000-000000000001','bulk_admin','Synthetic admin'),
 ('00000000-0000-4000-8000-000000000002','bulk_user','Synthetic user');
insert into public.toolya_amazon_previews(id,user_id,payload) values
 ('10000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000001','{"sourceId":"TEST0001","kind":"list","complete":true,"products":[{"asin":"TST0000001","title":"Synthetic fixture"}]}'),
 ('10000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000002','{"sourceId":"TEST0002","kind":"list","complete":true,"products":[{"asin":"TST0000002","title":"Synthetic fixture B"}]}'),
 ('10000000-0000-4000-8000-000000000003','00000000-0000-4000-8000-000000000001','{"sourceId":"TEST0003","kind":"list","complete":true,"products":[{"asin":"TST0000003","title":"Synthetic fixture C"}]}'),
 ('10000000-0000-4000-8000-000000000004','00000000-0000-4000-8000-000000000001','{"kind":"list","complete":true,"products":[{"asin":"TST0000004","title":"Legacy unbound preview"}]}');
do $$ begin
 if has_function_privilege('anon','public.toolya_amazon_bulk_import(uuid,text,text)','EXECUTE') or not has_function_privilege('authenticated','public.toolya_amazon_bulk_import(uuid,text,text)','EXECUTE') then raise exception 'Unexpected bulk RPC ACL'; end if;
 if has_table_privilege('authenticated','toolya_private.amazon_bulk_sources','INSERT') or has_table_privilege('authenticated','toolya_private.amazon_bulk_sources','UPDATE') then raise exception 'Browser can rewrite source mapping'; end if;
end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
do $$ begin
 begin perform public.toolya_amazon_bulk_import('10000000-0000-4000-8000-000000000002','TEST0002','Fixture user'); raise exception 'Ordinary user accepted'; exception when raise_exception then if sqlerrm<>'Not authorized' then raise; end if; end;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
select set_config('request.jwt.claims','{"is_anonymous":true}',true);
do $$ begin
 begin perform public.toolya_amazon_bulk_import('10000000-0000-4000-8000-000000000001','TEST0001','Fixture admin'); raise exception 'Anonymous identity accepted'; exception when raise_exception then if sqlerrm<>'Authentication required' then raise; end if; end;
end $$;
select set_config('request.jwt.claims','{"is_anonymous":false}',true);
do $$
declare first_import jsonb; retry jsonb;
begin
 begin perform public.toolya_amazon_bulk_import('10000000-0000-4000-8000-000000000002','TEST0002','Other preview'); raise exception 'Other preview accepted'; exception when raise_exception then if sqlerrm not like 'Invalid preview%' then raise; end if; end;
 begin perform public.toolya_amazon_bulk_import('10000000-0000-4000-8000-000000000001','TEST0009','Wrong source'); raise exception 'Mismatched source accepted'; exception when raise_exception then if sqlerrm not like 'Invalid preview%' then raise; end if; end;
 begin perform public.toolya_amazon_bulk_import('10000000-0000-4000-8000-000000000004','TEST0004','Unbound legacy preview'); raise exception 'Unbound preview accepted'; exception when raise_exception then if sqlerrm not like 'Invalid preview%' then raise; end if; end;
 first_import:=public.toolya_amazon_bulk_import('10000000-0000-4000-8000-000000000001','TEST0001','Fixture private');
 if first_import->>'skipped' is distinct from 'false' or first_import->>'sourceUrl' is distinct from 'https://www.amazon.de/hz/wishlist/ls/TEST0001' then raise exception 'Valid import failed'; end if;
 -- Existing source acknowledgment works even if no preview is supplied.
 retry:=public.toolya_amazon_bulk_import(null,'TEST0001','Same source retry');
 if retry->>'skipped' is distinct from 'true' or retry->>'listId' is distinct from first_import->>'listId' then raise exception 'Same-source retry failed'; end if;
 begin perform public.toolya_amazon_bulk_import('10000000-0000-4000-8000-000000000001','TEST0005','Consumed source replay'); raise exception 'Consumed preview accepted for another source'; exception when raise_exception then if sqlerrm not like 'Invalid preview%' then raise; end if; end;
 perform public.toolya_amazon_import('10000000-0000-4000-8000-000000000003','Fixture public','public',null);
 begin perform public.toolya_amazon_bulk_import('10000000-0000-4000-8000-000000000003','TEST0003','Public preview replay'); raise exception 'Already public preview accepted'; exception when raise_exception then if sqlerrm not like 'Invalid preview%' then raise; end if; end;
 if not exists(select from public.wishlist_lists where id=(first_import->>'listId')::uuid and visibility='private' and description='Quelle: https://www.amazon.de/hz/wishlist/ls/TEST0001') then raise exception 'Private list or original source changed'; end if;
 if not exists(select from public.wishlist_lists where title='Fixture public' and visibility='public' and description='') then raise exception 'Ordinary public list changed'; end if;
end $$;
reset role;
do $$ begin
 if not (select relrowsecurity from pg_class where oid='toolya_private.amazon_bulk_sources'::regclass) then raise exception 'Internal mapping table without row security'; end if;
 if (select count(*) from toolya_private.amazon_bulk_sources)<>1 or not exists(select from toolya_private.amazon_bulk_sources where source_id='TEST0001') then raise exception 'Unexpected source mappings created'; end if;
 if (select count(*) from public.wishlist_lists)<>2 or (select count(*) from public.wishlist_wishes)<>2 then raise exception 'Duplicate or corrupt import'; end if;
 if exists(select from public.toolya_amazon_previews where id in ('10000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000004') and result is not null) then raise exception 'Rejected preview consumed'; end if;
end $$;
rollback;

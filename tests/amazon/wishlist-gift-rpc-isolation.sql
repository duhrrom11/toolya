-- Run after the original table/ACL migrations and the nine audited gift RPCs.
-- Three synthetic identities: wish owner, buyer A, buyer B.
-- No service credentials, external connections or production data.
begin;
insert into auth.users(id) values
 ('00000000-0000-4000-8000-000000000001'),
 ('00000000-0000-4000-8000-000000000002'),
 ('00000000-0000-4000-8000-000000000003');
insert into public.wishlist_profiles(user_id,handle,display_name) values
 ('00000000-0000-4000-8000-000000000001','owner_fixture','Fixture owner'),
 ('00000000-0000-4000-8000-000000000002','buyer_a_fixture','Fixture A'),
 ('00000000-0000-4000-8000-000000000003','buyer_b_fixture','Fixture B');
insert into public.wishlist_products(id,marketplace,asin,title) overriding system value values
 (11,'amazon.de','B000000011','Public fixture'),
 (12,'amazon.de','B000000012','Private fixture'),
 (13,'amazon.de','B000000013','Archived fixture'),
 (14,'amazon.de','B000000014','Private list fixture'),
 (15,'amazon.de','B000000015','Second public fixture');
insert into public.wishlist_wishes(id,user_id,product_id,visibility) overriding system value
select id,'00000000-0000-4000-8000-000000000001',id,case when id=12 then 'private' else 'public' end
from public.wishlist_products;
insert into public.wishlist_lists(id,user_id,title,visibility,archived) values
 ('10000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000001','Public list','public',false),
 ('10000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000001','Archived list','public',true),
 ('10000000-0000-4000-8000-000000000003','00000000-0000-4000-8000-000000000001','Private list','private',false);
insert into public.wishlist_list_items(list_id,user_id,wish_id) values
 ('10000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000001',11),
 ('10000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000001',12),
 ('10000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000001',13),
 ('10000000-0000-4000-8000-000000000003','00000000-0000-4000-8000-000000000001',14),
 ('10000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000001',15);
insert into public.wishlist_occasions(id,user_id,title,occasion_date) values
 ('20000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000002','Occasion A','2025-01-01'),
 ('20000000-0000-4000-8000-000000000003','00000000-0000-4000-8000-000000000003','Occasion B','2025-01-01');
insert into public.wishlist_gift_plans(id,user_id,occasion_id,title,source_wish_id,planned_amount,actual_amount,gift_year) values
 ('30000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000002','Plan A',11,30,25,2025),
 ('30000000-0000-4000-8000-000000000003','00000000-0000-4000-8000-000000000003','20000000-0000-4000-8000-000000000003','Plan B',11,700,600,2025);
insert into public.wishlist_occasion_budget_years(user_id,occasion_id,budget_year,budget_amount) values
 ('00000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000002',2025,50),
 ('00000000-0000-4000-8000-000000000003','20000000-0000-4000-8000-000000000003',2025,900);
insert into public.wishlist_gift_tasks(user_id,title,checklist_key,checklist_year,status) values
 ('00000000-0000-4000-8000-000000000002','Task A','fixture_a',2025,'done'),
 ('00000000-0000-4000-8000-000000000003','Task B','fixture_b',2025,'open');

-- Check the actual nine RPC ACLs, not just names or simulated responses.
do $$
declare signatures text[] := array[
 'public.wishlist_cancel_wish_reservation(bigint)',
 'public.wishlist_close_gift_year(integer,boolean)',
 'public.wishlist_gift_dashboard_reservations()',
 'public.wishlist_my_gift_coordination(integer)',
 'public.wishlist_my_gift_reservations(integer,timestamptz,bigint)',
 'public.wishlist_my_reservation_for_plan(bigint)',
 'public.wishlist_reservation_status(bigint[])',
 'public.wishlist_reserve_wish(bigint)',
 'public.wishlist_update_gift_progress(uuid,text,boolean)'];
 s text;
begin
 foreach s in array signatures loop
   if has_function_privilege('anon',s,'EXECUTE') or not has_function_privilege('authenticated',s,'EXECUTE') then
     raise exception 'Unexpected execution ACL for %',s;
   end if;
 end loop;
end $$;

set local role anon;
do $$ begin
 begin perform public.wishlist_reserve_wish(11); raise exception 'Anonymous reserve succeeded';
 exception when insufficient_privilege then null; end;
end $$;
reset role;

-- Even the authenticated role without a user identity cannot read or write.
set local role authenticated;
select set_config('request.jwt.claim.sub','',true);
do $$ begin
 if exists(select from public.wishlist_reservation_status(array[11]::bigint[]))
 or exists(select from public.wishlist_my_gift_reservations())
 or exists(select from public.wishlist_my_reservation_for_plan(11))
 or exists(select from public.wishlist_my_gift_coordination())
 or exists(select from public.wishlist_gift_dashboard_reservations()) then
   raise exception 'Missing identity disclosed gift data';
 end if;
 begin perform public.wishlist_reserve_wish(11); raise exception 'Missing identity reserved wish';
 exception when insufficient_privilege then null; end;
 begin perform public.wishlist_cancel_wish_reservation(11); raise exception 'Missing identity cancelled';
 exception when insufficient_privilege then null; end;
 begin perform public.wishlist_update_gift_progress('30000000-0000-4000-8000-000000000002','gifted',true); raise exception 'Missing identity updated plan';
 exception when insufficient_privilege then null; end;
 begin perform public.wishlist_close_gift_year(2025,true); raise exception 'Missing identity closed year';
 exception when insufficient_privilege then null; end;
end $$;

-- Owner cannot see reservation status on or reserve their own wishes.
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
do $$ begin
 if exists(select from public.wishlist_reservation_status(array[11,15]::bigint[])) then raise exception 'Owner saw gift surprise'; end if;
 begin perform public.wishlist_reserve_wish(11); raise exception 'Owner reserved own wish';
 exception when insufficient_privilege then null; end;
end $$;

-- Buyer A: only truly public wishes are available, reservation idempotent.
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
do $$
declare wish bigint; r record; next_page record;
begin
 if (select count(*) from public.wishlist_reservation_status(array[11,12,13,14,15,99]::bigint[]))<>2 then raise exception 'Nonpublic wish surfaced'; end if;
 foreach wish in array array[12,13,14,99]::bigint[] loop
   begin perform public.wishlist_reserve_wish(wish); raise exception 'Nonpublic wish reserved: %',wish;
   exception when insufficient_privilege then null; end;
 end loop;
 if public.wishlist_reserve_wish(11) is distinct from 'reserved_by_you'
 or public.wishlist_reserve_wish(11) is distinct from 'reserved_by_you'
 or public.wishlist_reserve_wish(15) is distinct from 'reserved_by_you' then raise exception 'Reservation/idempotency failed'; end if;
 if not exists(select from public.wishlist_my_reservation_for_plan(11) where product_id=11 and product_title='Public fixture') then raise exception 'Own reservation not usable for plan'; end if;
 if not exists(select from public.wishlist_gift_dashboard_reservations() where my_reservations=2 and linked_reservations=1) then raise exception 'Own dashboard counts incorrect'; end if;
 if (select count(*) from public.wishlist_my_gift_coordination())<>1 or not exists(select from public.wishlist_my_gift_coordination() where plan_id='30000000-0000-4000-8000-000000000002' and reservation_state='reserved_by_you') then raise exception 'Coordination disclosed foreign plan or incorrect state'; end if;
 select * into r from public.wishlist_my_gift_reservations(1);
 select * into next_page from public.wishlist_my_gift_reservations(1,r.created_at,r.wish_id);
 if r.wish_id is distinct from 15 or next_page.wish_id is distinct from 11 or exists(select from public.wishlist_my_gift_reservations(1,next_page.created_at,next_page.wish_id)) then raise exception 'Equal-time reservation pagination failed'; end if;
end $$;

-- Buyer B sees availability only, never A's identity or reservation metadata.
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000003',true);
do $$ begin
 if (select reservation_state from public.wishlist_reservation_status(array[11]::bigint[])) is distinct from 'already_reserved'
 or public.wishlist_reserve_wish(11) is distinct from 'already_reserved'
 or public.wishlist_cancel_wish_reservation(11) is distinct from false then raise exception 'Foreign reservation overwritten or cancelled'; end if;
 if exists(select from public.wishlist_my_gift_reservations()) or exists(select from public.wishlist_my_reservation_for_plan(11)) then raise exception 'Foreign reservation disclosed'; end if;
 if not exists(select from public.wishlist_gift_dashboard_reservations() where my_reservations=0 and linked_reservations=0) then raise exception 'Foreign counts disclosed'; end if;
 if (select count(*) from public.wishlist_my_gift_coordination())<>1 or not exists(select from public.wishlist_my_gift_coordination() where plan_id='30000000-0000-4000-8000-000000000003' and reservation_state='not_reserved_by_you') then raise exception 'Foreign plan/coordination disclosed'; end if;
 begin perform public.wishlist_update_gift_progress('30000000-0000-4000-8000-000000000002','gifted',true); raise exception 'Foreign gift changed';
 exception when insufficient_privilege then null; end;
end $$;

-- Owner withdraws a wish: existing reservation visible only as a redacted tombstone.
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
do $$ begin
 if exists(select from public.wishlist_reservation_status(array[11,15]::bigint[]))
 or exists(select from public.wishlist_my_gift_reservations())
 or exists(select from public.wishlist_my_reservation_for_plan(11)) then raise exception 'Owner saw gift surprise after reservation'; end if;
 if public.wishlist_cancel_wish_reservation(11) is distinct from false then raise exception 'Owner cancelled another buyer reservation'; end if;
end $$;
update public.wishlist_wishes set visibility='private' where id=15;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
do $$ begin
 if not exists(select from public.wishlist_my_gift_reservations() where wish_id=15 and not is_public and product_id is null and product_asin is null and collection_id is null and collection_title is null and product_title='Wunsch nicht mehr öffentlich') then raise exception 'Withdrawn wish not redacted'; end if;
 if exists(select from public.wishlist_my_reservation_for_plan(15)) or exists(select from public.wishlist_reservation_status(array[15]::bigint[])) then raise exception 'Withdrawn wish still usable'; end if;
 if public.wishlist_cancel_wish_reservation(15) is distinct from true then raise exception 'Cannot cancel own withdrawn reservation'; end if;
 begin perform public.wishlist_update_gift_progress('30000000-0000-4000-8000-000000000002','invalid',false); raise exception 'Invalid status accepted';
 exception when invalid_parameter_value then null; end;
 begin perform public.wishlist_update_gift_progress('30000000-0000-4000-8000-000000000002','planned',true); raise exception 'Premature release accepted';
 exception when invalid_parameter_value then null; end;
 if public.wishlist_update_gift_progress('30000000-0000-4000-8000-000000000002','gifted',true) is distinct from 'gifted' then raise exception 'Gift update failed'; end if;
 -- Separate statement: STABLE readers use the snapshot of their calling statement.
 if exists(select from public.wishlist_my_reservation_for_plan(11)) then raise exception 'Gifted release failed'; end if;
 begin perform public.wishlist_close_gift_year(2025,false); raise exception 'Close without confirmation accepted';
 exception when invalid_parameter_value then null; end;
 begin perform public.wishlist_close_gift_year(2025,null); raise exception 'Close with NULL confirmation accepted';
 exception when invalid_parameter_value then null; end;
 begin perform public.wishlist_close_gift_year(1899,true); raise exception 'Bad year accepted';
 exception when invalid_parameter_value then null; end;
 if public.wishlist_close_gift_year(2025,true) is null then raise exception 'Close year did not return ID'; end if;
 begin perform public.wishlist_close_gift_year(2025,true); raise exception 'Duplicate closing accepted';
 exception when unique_violation then null; end;
end $$;

-- Buyer B can now reserve a released wish; same year closing remains account-scoped.
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000003',true);
do $$ begin
 if public.wishlist_reserve_wish(11) is distinct from 'reserved_by_you' then raise exception 'Released wish not available'; end if;
 if public.wishlist_close_gift_year(2025,true) is null then raise exception 'Other account could not close same year'; end if;
end $$;

reset role;
do $$ begin
 if not exists(select from public.wishlist_gift_year_closings where user_id='00000000-0000-4000-8000-000000000002' and closing_year=2025 and gift_count=1 and gifted_count=1 and planned_total=30 and actual_total=25 and budget_total=50 and task_count=1 and task_done_count=1 and gifts_snapshot->0->>'title'='Plan A' and budgets_snapshot->0->>'occasion_title'='Occasion A' and tasks_snapshot->0->>'title'='Task A') then raise exception 'A snapshot not isolated'; end if;
 if not exists(select from public.wishlist_gift_year_closings where user_id='00000000-0000-4000-8000-000000000003' and closing_year=2025 and gift_count=1 and gifted_count=0 and planned_total=700 and actual_total=600 and budget_total=900 and task_count=1 and task_done_count=0 and gifts_snapshot->0->>'title'='Plan B' and budgets_snapshot->0->>'occasion_title'='Occasion B' and tasks_snapshot->0->>'title'='Task B') then raise exception 'B snapshot not isolated'; end if;
 if (select count(*) from public.wishlist_gift_year_closings)<>2 then raise exception 'Unexpected year closing count'; end if;
end $$;
rollback;

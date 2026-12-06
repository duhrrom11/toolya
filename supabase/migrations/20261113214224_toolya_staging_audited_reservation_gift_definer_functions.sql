CREATE OR REPLACE FUNCTION public.wishlist_cancel_wish_reservation(p_wish_id bigint)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_uid uuid:=auth.uid();
begin
 if v_uid is null then raise exception 'Anmeldung erforderlich' using errcode='42501';end if;
 delete from public.wishlist_gift_reservations where wish_id=p_wish_id and reserver_id=v_uid;
 return found;
end $function$
;
CREATE OR REPLACE FUNCTION public.wishlist_close_gift_year(p_year integer, p_confirm boolean DEFAULT false)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_uid uuid:=auth.uid();v_id uuid;v_gifts jsonb;v_budgets jsonb;v_tasks jsonb;v_count integer;v_gifted integer;v_task_count integer;v_task_done integer;v_planned numeric;v_actual numeric;v_budget numeric;
begin
 if v_uid is null then raise exception 'Anmeldung erforderlich' using errcode='42501';end if;
 if not p_confirm or p_confirm is null then raise exception 'Ausdrückliche Bestätigung erforderlich' using errcode='22023';end if;
 if p_year is null or p_year<1900 or p_year>extract(year from current_date)::integer then raise exception 'Ungültiges Abschlussjahr' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtext(v_uid::text),p_year);
 if exists(select 1 from public.wishlist_gift_year_closings c where c.user_id=v_uid and c.closing_year=p_year) then raise exception 'Jahr wurde bereits abgeschlossen' using errcode='23505';end if;
 select count(*)::integer,count(*) filter(where g.status='gifted')::integer,coalesce(sum(g.planned_amount),0),coalesce(sum(g.actual_amount),0),
 coalesce(jsonb_agg(jsonb_build_object('id',g.id,'occasion_id',g.occasion_id,'title',g.title,'status',g.status,'planned_amount',g.planned_amount,'actual_amount',g.actual_amount,'gift_year_source',g.gift_year_source) order by g.id),'[]'::jsonb)
 into v_count,v_gifted,v_planned,v_actual,v_gifts from public.wishlist_gift_plans g where g.user_id=v_uid and g.gift_year=p_year;
 select coalesce(sum(b.budget_amount),0),coalesce(jsonb_agg(jsonb_build_object('occasion_id',b.occasion_id,'budget_year',b.budget_year,'budget_amount',b.budget_amount,'occasion_title',o.title) order by b.occasion_id),'[]'::jsonb)
 into v_budget,v_budgets from public.wishlist_occasion_budget_years b join public.wishlist_occasions o on o.id=b.occasion_id and o.user_id=v_uid where b.user_id=v_uid and b.budget_year=p_year;
 select count(*)::integer,count(*) filter(where t.status='done')::integer,
 coalesce(jsonb_agg(jsonb_build_object('id',t.id,'occasion_id',t.occasion_id,'title',t.title,'status',t.status,'due_date',t.due_date,'priority',t.priority,'checklist_key',t.checklist_key,'archived_at',t.archived_at) order by t.due_date nulls last,t.id),'[]'::jsonb)
 into v_task_count,v_task_done,v_tasks from public.wishlist_gift_tasks t where t.user_id=v_uid and t.checklist_year=p_year and t.checklist_key is not null;
 insert into public.wishlist_gift_year_closings(user_id,closing_year,gift_count,gifted_count,planned_total,actual_total,budget_total,gifts_snapshot,budgets_snapshot,tasks_snapshot,task_count,task_done_count)
 values(v_uid,p_year,v_count,v_gifted,v_planned,v_actual,v_budget,v_gifts,v_budgets,v_tasks,v_task_count,v_task_done) returning id into v_id;
 return v_id;
end $function$
;
CREATE OR REPLACE FUNCTION public.wishlist_gift_dashboard_reservations()
 RETURNS TABLE(my_reservations bigint, linked_reservations bigint)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select
 (select count(*) from public.wishlist_gift_reservations r where r.reserver_id=auth.uid()),
 (select count(distinct r.wish_id) from public.wishlist_gift_reservations r
 join public.wishlist_gift_plans g on g.source_wish_id=r.wish_id and g.user_id=auth.uid()
 where r.reserver_id=auth.uid())
 where auth.uid() is not null
$function$
;
CREATE OR REPLACE FUNCTION public.wishlist_my_gift_coordination(p_limit integer DEFAULT 100)
 RETURNS TABLE(plan_id uuid, wish_id bigint, reservation_state text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select g.id,g.source_wish_id,
 case when r.reserver_id=auth.uid() then 'reserved_by_you' else 'not_reserved_by_you' end
 from public.wishlist_gift_plans g
 left join public.wishlist_gift_reservations r on r.wish_id=g.source_wish_id and r.reserver_id=auth.uid()
 where auth.uid() is not null and g.user_id=auth.uid() and g.source_wish_id is not null
 order by g.created_at desc,g.id desc
 limit least(greatest(coalesce(p_limit,100),1),500)
$function$
;
CREATE OR REPLACE FUNCTION public.wishlist_my_gift_reservations(p_limit integer DEFAULT 50, p_before timestamp with time zone DEFAULT NULL::timestamp with time zone, p_before_wish_id bigint DEFAULT NULL::bigint)
 RETURNS TABLE(wish_id bigint, created_at timestamp with time zone, product_id bigint, product_title text, product_asin text, collection_id uuid, collection_title text, is_public boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select r.wish_id,r.created_at,
 case when w.visibility='public' and l.id is not null then p.id else null::bigint end,
 case when w.visibility='public' and l.id is not null then p.title else 'Wunsch nicht mehr öffentlich'::text end,
 case when w.visibility='public' and l.id is not null then p.asin else null::text end,
 l.id,l.title,(w.visibility='public' and l.id is not null)
 from public.wishlist_gift_reservations r
 join public.wishlist_wishes w on w.id=r.wish_id
 left join lateral (
   select li.list_id as id,wl.title
   from public.wishlist_list_items li join public.wishlist_lists wl on wl.id=li.list_id
   where li.wish_id=r.wish_id and wl.user_id=w.user_id and wl.visibility='public' and wl.archived=false and w.visibility='public'
   order by li.created_at desc,li.list_id desc limit 1
 ) l on true
 left join public.wishlist_products p on p.id=w.product_id and w.visibility='public' and l.id is not null
 where auth.uid() is not null and r.reserver_id=auth.uid()
 and (p_before is null or r.created_at<p_before or (r.created_at=p_before and p_before_wish_id is not null and r.wish_id<p_before_wish_id))
 order by r.created_at desc,r.wish_id desc
 limit least(greatest(coalesce(p_limit,50),1),100)
$function$
;
CREATE OR REPLACE FUNCTION public.wishlist_my_reservation_for_plan(p_wish_id bigint)
 RETURNS TABLE(wish_id bigint, product_id bigint, product_title text, collection_id uuid)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select r.wish_id,p.id,p.title,l.id
 from public.wishlist_gift_reservations r
 join public.wishlist_wishes w on w.id=r.wish_id and w.visibility='public'
 join public.wishlist_products p on p.id=w.product_id
 left join lateral (select li.list_id as id from public.wishlist_list_items li join public.wishlist_lists wl on wl.id=li.list_id where li.wish_id=w.id and wl.user_id=w.user_id and wl.visibility='public' and wl.archived=false order by li.created_at desc limit 1) l on true
 where auth.uid() is not null and r.reserver_id=auth.uid() and r.wish_id=p_wish_id and l.id is not null
$function$
;
CREATE OR REPLACE FUNCTION public.wishlist_reservation_status(p_wish_ids bigint[])
 RETURNS TABLE(wish_id bigint, reservation_state text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select w.id,case when r.reserver_id=auth.uid() then 'reserved_by_you' when r.wish_id is not null then 'already_reserved' else 'available' end
 from public.wishlist_wishes w
 left join public.wishlist_gift_reservations r on r.wish_id=w.id
 where auth.uid() is not null and w.id=any(p_wish_ids) and w.visibility='public' and w.user_id<>auth.uid()
 and exists(select 1 from public.wishlist_list_items li join public.wishlist_lists l on l.id=li.list_id where li.wish_id=w.id and l.user_id=w.user_id and l.visibility='public' and l.archived=false)
 limit 100
$function$
;
CREATE OR REPLACE FUNCTION public.wishlist_reserve_wish(p_wish_id bigint)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_uid uuid:=auth.uid();v_owner uuid;v_visibility text;
begin
 if v_uid is null then raise exception 'Anmeldung erforderlich' using errcode='42501';end if;
 select w.user_id,w.visibility into v_owner,v_visibility from public.wishlist_wishes w where w.id=p_wish_id;
 if not found or v_visibility<>'public' or v_owner=v_uid then raise exception 'Wunsch nicht reservierbar' using errcode='42501';end if;
 if not exists(select 1 from public.wishlist_list_items li join public.wishlist_lists l on l.id=li.list_id where li.wish_id=p_wish_id and l.visibility='public' and l.archived=false and l.user_id=v_owner) then raise exception 'Wunsch nicht in öffentlicher Sammlung' using errcode='42501';end if;
 insert into public.wishlist_gift_reservations(wish_id,reserver_id) values(p_wish_id,v_uid) on conflict(wish_id) do nothing;
 if exists(select 1 from public.wishlist_gift_reservations where wish_id=p_wish_id and reserver_id=v_uid) then return 'reserved_by_you';end if;
 return 'already_reserved';
end $function$
;
CREATE OR REPLACE FUNCTION public.wishlist_update_gift_progress(p_plan_id uuid, p_status text, p_release_reservation boolean DEFAULT false)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_uid uuid:=auth.uid();v_wish bigint;v_old text;
begin
 if v_uid is null then raise exception 'Anmeldung erforderlich' using errcode='42501';end if;
 if p_status not in ('idea','planned','purchased','wrapped','gifted') or p_status is null then raise exception 'Ungültiger Status' using errcode='22023';end if;
 select g.source_wish_id,g.status into v_wish,v_old from public.wishlist_gift_plans g where g.id=p_plan_id and g.user_id=v_uid for update;
 if not found then raise exception 'Geschenk nicht gefunden' using errcode='42501';end if;
 if p_release_reservation and p_status<>'gifted' then raise exception 'Freigabe nur beim Verschenken' using errcode='22023';end if;
 update public.wishlist_gift_plans set status=p_status,updated_at=now() where id=p_plan_id and user_id=v_uid;
 if p_release_reservation and v_wish is not null then
  delete from public.wishlist_gift_reservations where wish_id=v_wish and reserver_id=v_uid;
 end if;
 return p_status;
end $function$
;revoke all on function public.wishlist_cancel_wish_reservation(bigint),public.wishlist_close_gift_year(integer,boolean),public.wishlist_gift_dashboard_reservations(),public.wishlist_my_gift_coordination(integer),public.wishlist_my_gift_reservations(integer,timestamptz,bigint),public.wishlist_my_reservation_for_plan(bigint),public.wishlist_reservation_status(bigint[]),public.wishlist_reserve_wish(bigint),public.wishlist_update_gift_progress(uuid,text,boolean) from public,anon,authenticated;grant execute on function public.wishlist_cancel_wish_reservation(bigint),public.wishlist_close_gift_year(integer,boolean),public.wishlist_gift_dashboard_reservations(),public.wishlist_my_gift_coordination(integer),public.wishlist_my_gift_reservations(integer,timestamptz,bigint),public.wishlist_my_reservation_for_plan(bigint),public.wishlist_reservation_status(bigint[]),public.wishlist_reserve_wish(bigint),public.wishlist_update_gift_progress(uuid,text,boolean) to authenticated;
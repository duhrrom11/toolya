CREATE OR REPLACE FUNCTION public.wishlist_create_occasion_checklist_year(p_occasion_id uuid, p_template text, p_year integer)
 RETURNS integer
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare v_uid uuid:=auth.uid();v_date date;v_yearly boolean;v_target date;v_count integer:=0;v_item record;v_today_year integer:=extract(year from current_date)::integer;
begin
 if v_uid is null then raise exception 'Anmeldung erforderlich' using errcode='42501';end if;
 select o.occasion_date,o.repeats_yearly into v_date,v_yearly from public.wishlist_occasions o where o.id=p_occasion_id and o.user_id=v_uid;
 if not found then raise exception 'Anlass nicht gefunden' using errcode='42501';end if;
 if p_template not in ('standard','last_minute','shipping') or p_template is null then raise exception 'Unbekanntes Aufgabenpaket' using errcode='22023';end if;
 if p_year is null or p_year<v_today_year-10 or p_year>v_today_year+10 then raise exception 'Jahr außerhalb des erlaubten Bereichs' using errcode='22023';end if;
 if not v_yearly and p_year<>extract(year from v_date)::integer then raise exception 'Einmaliger Anlass hat ein anderes Jahr' using errcode='22023';end if;
 v_target:=make_date(p_year,extract(month from v_date)::integer,least(extract(day from v_date)::integer,extract(day from (date_trunc('month',make_date(p_year,extract(month from v_date)::integer,1))+interval '1 month - 1 day'))::integer));
 for v_item in select * from (values
 ('standard','idea','Geschenkideen sammeln',21,2,3),('standard','order','Geschenk bestellen',14,1,3),('standard','wrap','Geschenk verpacken',2,2,1),('standard','card','Grußkarte schreiben',3,2,1),('standard','give','Geschenk überreichen',0,2,0),
 ('last_minute','choose','Geschenk auswählen',5,1,1),('last_minute','buy','Geschenk besorgen',3,1,1),('last_minute','wrap','Geschenk verpacken',1,2,0),('last_minute','give','Geschenk überreichen',0,2,0),
 ('shipping','choose','Geschenk auswählen',28,2,3),('shipping','order','Geschenk bestellen',21,1,3),('shipping','ship','Geschenk versenden',10,1,3),('shipping','confirm','Lieferung prüfen',3,2,1)
 ) as t(template,key,title,days_before,priority,reminder_days) where template=p_template loop
 insert into public.wishlist_gift_tasks(user_id,occasion_id,title,due_date,status,priority,reminder_days,checklist_key,checklist_year)
 values(v_uid,p_occasion_id,v_item.title,v_target-v_item.days_before,'open',v_item.priority,v_item.reminder_days,p_template||'_'||v_item.key,p_year)
 on conflict(user_id,occasion_id,checklist_year,checklist_key) where checklist_key is not null and occasion_id is not null and checklist_year is not null do nothing;
 if found then v_count:=v_count+1;end if;
 end loop;
 return v_count;
end $function$
;
CREATE OR REPLACE FUNCTION public.wishlist_create_occasion_checklist(p_occasion_id uuid, p_template text DEFAULT 'standard'::text)
 RETURNS integer
 LANGUAGE sql
 SET search_path TO ''
AS $function$
 select public.wishlist_create_occasion_checklist_year(p_occasion_id,p_template,extract(year from current_date)::integer)
$function$
;
CREATE OR REPLACE FUNCTION public.wishlist_notification_feed(p_before timestamp with time zone DEFAULT NULL::timestamp with time zone, p_limit integer DEFAULT 20, p_before_key text DEFAULT NULL::text)
 RETURNS TABLE(event_key text, event_type text, actor_id uuid, list_id uuid, title text, created_at timestamp with time zone, read_at timestamp with time zone)
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
 with me as (select auth.uid() as uid),
 prefs as (select coalesce((select new_collections from public.wishlist_notification_preferences where user_id=(select uid from me)),true) as collections_on,
 coalesce((select new_followers from public.wishlist_notification_preferences where user_id=(select uid from me)),true) as followers_on,
 coalesce((select collection_likes from public.wishlist_notification_preferences where user_id=(select uid from me)),true) as likes_on),
 events as (
 select ('collection:'||l.id::text) as event_key,'collection'::text as event_type,l.user_id as actor_id,l.id as list_id,l.title as title,l.created_at
 from public.wishlist_lists l
 where l.visibility='public' and l.archived=false and (select collections_on from prefs)
 and exists(select 1 from public.wishlist_follows f where f.follower_id=(select uid from me) and f.followed_id=l.user_id and f.created_at<=l.created_at)
 union all
 select ('follow:'||f.follower_id::text) as event_key,'follow'::text,f.follower_id as actor_id,null::uuid as list_id,'Neuer Follower'::text as title,f.created_at
 from public.wishlist_follows f where f.followed_id=(select uid from me) and (select followers_on from prefs)
 union all
 select ('like:'||k.list_id::text||':'||k.user_id::text) as event_key,'like'::text,k.user_id as actor_id,k.list_id as list_id,l.title as title,k.created_at
 from public.wishlist_collection_likes k join public.wishlist_lists l on l.id=k.list_id
 where l.user_id=(select uid from me) and l.visibility='public' and l.archived=false and k.user_id<>(select uid from me) and (select likes_on from prefs)
 )
 select e.event_key,e.event_type,e.actor_id,e.list_id,e.title,e.created_at,r.read_at
 from events e left join public.wishlist_notification_reads r on r.user_id=(select uid from me) and r.event_key=e.event_key
 where (select uid from me) is not null and (p_before is null or e.created_at<p_before or (e.created_at=p_before and p_before_key is not null and e.event_key<p_before_key))
 order by e.created_at desc,e.event_key desc limit least(greatest(coalesce(p_limit,20),1),50)
$function$
;
CREATE OR REPLACE FUNCTION public.wishlist_rollover_gift_tasks(p_occasion_id uuid, p_from_year integer, p_to_year integer, p_task_ids uuid[])
 RETURNS integer
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare v_uid uuid:=auth.uid();v_occasion date;v_repeats boolean;v_from_date date;v_to_date date;v_count integer:=0;v_today_year integer:=extract(year from current_date)::integer;
begin
 if v_uid is null then raise exception 'Anmeldung erforderlich' using errcode='42501';end if;
 if p_from_year is null or p_to_year is null or p_to_year<>p_from_year+1 or p_to_year<v_today_year-10 or p_to_year>v_today_year+10 then raise exception 'Ungültiger Jahreswechsel' using errcode='22023';end if;
 if p_task_ids is null or cardinality(p_task_ids)=0 or cardinality(p_task_ids)>100 then raise exception 'Bitte 1 bis 100 Aufgaben wählen' using errcode='22023';end if;
 select occasion_date,repeats_yearly into v_occasion,v_repeats from public.wishlist_occasions where id=p_occasion_id and user_id=v_uid;
 if not found or not v_repeats then raise exception 'Nur eigene jährlich wiederkehrende Anlässe erlaubt' using errcode='42501';end if;
 v_from_date:=make_date(p_from_year,extract(month from v_occasion)::integer,least(extract(day from v_occasion)::integer,extract(day from (date_trunc('month',make_date(p_from_year,extract(month from v_occasion)::integer,1))+interval '1 month - 1 day'))::integer));
 v_to_date:=make_date(p_to_year,extract(month from v_occasion)::integer,least(extract(day from v_occasion)::integer,extract(day from (date_trunc('month',make_date(p_to_year,extract(month from v_occasion)::integer,1))+interval '1 month - 1 day'))::integer));
 if (select count(distinct x) from unnest(p_task_ids) x)<>(select count(*) from public.wishlist_gift_tasks t where t.id=any(p_task_ids) and t.user_id=v_uid and t.occasion_id=p_occasion_id and t.checklist_year=p_from_year and t.checklist_key is not null) then raise exception 'Auswahl enthält fremde oder unpassende Aufgaben' using errcode='42501';end if;
 insert into public.wishlist_gift_tasks(user_id,occasion_id,title,due_date,status,priority,reminder_days,notes,checklist_key,checklist_year)
 select v_uid,p_occasion_id,t.title,case when t.due_date is null then null else v_to_date+(t.due_date-v_from_date) end,'open',t.priority,t.reminder_days,t.notes,t.checklist_key,p_to_year
 from public.wishlist_gift_tasks t where t.id=any(p_task_ids) and t.user_id=v_uid and t.occasion_id=p_occasion_id and t.checklist_year=p_from_year and t.checklist_key is not null
 on conflict(user_id,occasion_id,checklist_year,checklist_key) where checklist_key is not null and occasion_id is not null and checklist_year is not null do nothing;
 get diagnostics v_count=row_count;
 return v_count;
end $function$
;revoke all on function public.wishlist_create_occasion_checklist_year(uuid,text,integer),public.wishlist_create_occasion_checklist(uuid,text),public.wishlist_rollover_gift_tasks(uuid,integer,integer,uuid[]),public.wishlist_notification_feed(timestamptz,integer,text) from public,anon,authenticated;grant execute on function public.wishlist_create_occasion_checklist_year(uuid,text,integer),public.wishlist_create_occasion_checklist(uuid,text),public.wishlist_rollover_gift_tasks(uuid,integer,integer,uuid[]) to authenticated;grant execute on function public.wishlist_notification_feed(timestamptz,integer,text) to anon,authenticated;
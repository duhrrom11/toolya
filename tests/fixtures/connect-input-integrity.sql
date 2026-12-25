-- Loaded by connect-postgres-isolated.sql after the original migration and
-- regression tests. All records remain in a disposable local/CI database.
begin;
do $$ begin
 if has_function_privilege('anon','public.toolya_connect_car_to_budget(text,bigint,bigint)','EXECUTE') or has_function_privilege('anon','public.toolya_connect_expense_to_budget(text,text,bigint,bigint)','EXECUTE') or has_table_privilege('authenticated','public.connect_transfers','INSERT') then raise exception 'Migration broadened RPC or journal access'; end if;
end $$;
update public.user_data set data='{"events":[
 {"id":"991","title":"Missing date","cost":9.5},
 {"id":"992","title":"Missing amount","date":"2024-02-29"},
 {"id":"993","title":"Bad date","date":"2025-02-29","cost":2},
 {"id":"994","title":"Valid leap date","date":"2024-02-29","cost":7.5}
]}' where user_id='11111111-1111-4111-8111-111111111111' and tool='autokosten-reifenwechsel';
update public.user_data set data='{"events":[
 {"id":"991","title":"Missing date","cost":9.5},
 {"id":"992","title":"Missing amount","date":"2024-02-29"},
 {"id":"993","title":"Bad date","date":"2025-02-29","cost":2},
 {"id":"994","title":"Valid leap date","date":"2024-02-29","cost":7.5}
]}' where user_id='11111111-1111-4111-8111-111111111111' and tool='haustier-gesundheitspass';
update public.user_data set data='{"sessions":[
 {"id":"991","desc":"Missing date","cost":9.5},
 {"id":"992","desc":"Missing amount","date":"29.2.2024 12:00"},
 {"id":"993","desc":"Bad date","date":"29.2.2025 12:00","cost":2},
 {"id":"994","desc":"Valid leap date","date":"29.2.2024 12:00","cost":7.5}
]}' where user_id='11111111-1111-4111-8111-111111111111' and tool='parkplatz-merker-parkschein-timer';
set local role authenticated;
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',true);
select set_config('request.jwt.claims','{"is_anonymous":false}',true);
do $$
declare source text; source_id text;
begin
 foreach source_id in array array['991','992','993'] loop
   begin
     perform public.toolya_connect_car_to_budget(source_id,1,4);
     raise exception 'Car invalid source accepted: %',source_id;
   exception when invalid_parameter_value then null; end;
   foreach source in array array['haustier-gesundheitspass','parkplatz-merker-parkschein-timer'] loop
     begin
       perform public.toolya_connect_expense_to_budget(source,source_id,1,4);
       raise exception 'Invalid expense accepted: % / %',source,source_id;
     exception when invalid_parameter_value then null; end;
   end loop;
 end loop;
 begin perform public.toolya_connect_expense_to_budget(null,'994',1,4); raise exception 'Null source tool accepted';
 exception when invalid_parameter_value then null; end;
 if not exists(select from public.user_data where tool='haushaltsbuch-kassenbon' and revision=4 and jsonb_array_length(data->'entries')=3) or (select count(*) from public.connect_transfers)<>3 then
   raise exception 'Rejected transfer changed target or journal';
 end if;
end $$;

-- Existing valid 16-digit receipt IDs must not cause duplicate new IDs.
-- Check the exact value and monotonic progression across both RPCs.
update public.user_data set data=jsonb_set(data,'{entries}',(data->'entries')||jsonb_build_array(jsonb_build_object('id',1000000000000000::bigint)))
 where tool='haushaltsbuch-kassenbon';
do $$
declare r record;
begin
 select * into r from public.toolya_connect_car_to_budget('994',1,4);
 if r.status is distinct from 'imported' or r.receipt_id is distinct from 1000000000000001 or r.target_revision is distinct from 5 then raise exception 'Car receipt ID or revision incorrect: %',row_to_json(r); end if;
 select * into r from public.toolya_connect_expense_to_budget('haustier-gesundheitspass','994',1,5);
 if r.status is distinct from 'imported' or r.receipt_id is distinct from 1000000000000002 or r.target_revision is distinct from 6 then raise exception 'Pet receipt ID or revision incorrect: %',row_to_json(r); end if;
 select * into r from public.toolya_connect_expense_to_budget('parkplatz-merker-parkschein-timer','994',1,6);
 if r.status is distinct from 'imported' or r.receipt_id is distinct from 1000000000000003 or r.target_revision is distinct from 7 then raise exception 'Parking receipt ID or revision incorrect: %',row_to_json(r); end if;
 if (select count(*) from public.user_data cross join lateral jsonb_array_elements(data->'entries') e where tool='haushaltsbuch-kassenbon' and e->>'date'='2024-02-29' and (e->>'id')::bigint>1000000000000000)<>3 then raise exception 'Valid leap dates mapped incorrectly'; end if;
end $$;

-- Missing arrays are validation errors, never implicit mutation or SQL NOT NULL errors.
reset role;
update public.user_data set data='{}' where user_id='11111111-1111-4111-8111-111111111111' and tool in ('autokosten-reifenwechsel','haustier-gesundheitspass','parkplatz-merker-parkschein-timer');
set local role authenticated;
do $$
begin
 begin perform public.toolya_connect_car_to_budget('995',1,7); raise exception 'Missing car array accepted';
 exception when invalid_parameter_value then null; end;
 begin perform public.toolya_connect_expense_to_budget('haustier-gesundheitspass','995',1,7); raise exception 'Missing pet array accepted';
 exception when invalid_parameter_value then null; end;
 begin perform public.toolya_connect_expense_to_budget('parkplatz-merker-parkschein-timer','995',1,7); raise exception 'Missing parking array accepted';
 exception when invalid_parameter_value then null; end;
 if (select count(*) from public.connect_transfers)<>6 then raise exception 'Malformed source created transfer'; end if;
end $$;

-- Target missing entries and maximum safe ID also reject before any journal write.
reset role;
update public.user_data set data='{"events":[{"id":"995","title":"Fixture","date":"2024-02-29","cost":1}]}' where user_id='11111111-1111-4111-8111-111111111111' and tool in ('autokosten-reifenwechsel','haustier-gesundheitspass');
update public.user_data set data='{"sessions":[{"id":"995","desc":"Fixture","date":"29.2.2024 12:00","cost":1}]}' where user_id='11111111-1111-4111-8111-111111111111' and tool='parkplatz-merker-parkschein-timer';
update public.user_data set data='{}' where user_id='11111111-1111-4111-8111-111111111111' and tool='haushaltsbuch-kassenbon';
set local role authenticated;
do $$
begin
 begin perform public.toolya_connect_car_to_budget('995',1,7); raise exception 'Missing target array in car transfer accepted';
 exception when invalid_parameter_value then null; end;
 begin perform public.toolya_connect_expense_to_budget('haustier-gesundheitspass','995',1,7); raise exception 'Missing target array in expense transfer accepted';
 exception when invalid_parameter_value then null; end;
end $$;
update public.user_data set data='{"entries":[{"id":9007199254740991}]}' where tool='haushaltsbuch-kassenbon';
do $$
begin
 begin perform public.toolya_connect_car_to_budget('995',1,7); raise exception 'Unsafe car receipt ID accepted';
 exception when invalid_parameter_value then null; end;
 begin perform public.toolya_connect_expense_to_budget('parkplatz-merker-parkschein-timer','995',1,7); raise exception 'Unsafe expense receipt ID accepted';
 exception when invalid_parameter_value then null; end;
 if not exists(select from public.user_data where tool='haushaltsbuch-kassenbon' and revision=7 and data='{"entries":[{"id":9007199254740991}]}'::jsonb) or (select count(*) from public.connect_transfers)<>6 then raise exception 'Rejected transfer changed target or journal'; end if;
end $$;

-- Anonymous Supabase identity with an authenticated DB role still cannot transfer.
select set_config('request.jwt.claims','{"is_anonymous":true}',true);
do $$
begin
 begin perform public.toolya_connect_car_to_budget('995',1,7); raise exception 'Anonymous identity car transfer accepted';
 exception when sqlstate '28000' then null; end;
 begin perform public.toolya_connect_expense_to_budget('haustier-gesundheitspass','995',1,7); raise exception 'Anonymous identity expense transfer accepted';
 exception when sqlstate '28000' then null; end;
end $$;
reset role;
rollback;

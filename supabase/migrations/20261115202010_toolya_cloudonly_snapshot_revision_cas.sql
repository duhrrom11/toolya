alter table public.user_data add column if not exists revision bigint not null default 1;
alter table public.user_data add constraint user_data_revision_positive check (revision >= 1);
create or replace function public.toolya_save_snapshot(p_tool text,p_data jsonb,p_expected_revision bigint)
returns table(revision bigint,data jsonb)
language plpgsql security invoker set search_path = ''
as $$
declare v_uid uuid := (select auth.uid()); v_existing bigint; v_new bigint;
begin
 if v_uid is null or (select coalesce((auth.jwt()->>'is_anonymous')::boolean,false)) then
  raise exception 'Verified account required' using errcode='28000';
 end if;
 if p_tool is null or p_tool !~ '^[a-zA-Z0-9_-]{1,80}$' or p_data is null or jsonb_typeof(p_data)<>'object'
    or octet_length(p_data::text)>4200000 then
  raise exception 'Invalid snapshot' using errcode='22023';
 end if;
 if p_expected_revision is not null and p_expected_revision < 1 then
  raise exception 'Invalid expected revision' using errcode='22023';
 end if;
 if p_expected_revision is null then
  insert into public.user_data(user_id,tool,data,revision)
   values(v_uid,p_tool,p_data,1)
   on conflict(user_id,tool) do nothing
   returning public.user_data.revision into v_new;
  if v_new is null then raise exception 'Cloud revision conflict' using errcode='40001'; end if;
 else
  update public.user_data as d set data=p_data,revision=d.revision+1,updated_at=now()
   where d.user_id=v_uid and d.tool=p_tool and d.revision=p_expected_revision
   returning d.revision into v_new;
  if v_new is null then raise exception 'Cloud revision conflict' using errcode='40001'; end if;
 end if;
 return query select d.revision,d.data from public.user_data d where d.user_id=v_uid and d.tool=p_tool and d.revision=v_new;
end $$;
revoke all on function public.toolya_save_snapshot(text,jsonb,bigint) from public,anon;
grant execute on function public.toolya_save_snapshot(text,jsonb,bigint) to authenticated;
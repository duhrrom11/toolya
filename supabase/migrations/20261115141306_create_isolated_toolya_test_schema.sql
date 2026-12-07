create schema if not exists toolya_test;
revoke all on schema toolya_test from public, anon, authenticated;
create table if not exists toolya_test.user_data (
  id bigint generated always as identity primary key,
  user_id uuid not null,
  tool text not null,
  data jsonb not null,
  revision bigint not null default 1 check (revision > 0),
  created_at timestamp without time zone default now(),
  updated_at timestamp without time zone default now(),
  constraint toolya_test_user_tool_unique unique (user_id, tool)
);
alter table toolya_test.user_data enable row level security;
revoke all on toolya_test.user_data from public, anon, authenticated;
create policy toolya_test_select on toolya_test.user_data for select to authenticated using ((select auth.uid()) = user_id);
create policy toolya_test_insert on toolya_test.user_data for insert to authenticated with check ((select auth.uid()) = user_id);
create policy toolya_test_update on toolya_test.user_data for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create function toolya_test.save_snapshot(p_tool text,p_data jsonb,p_expected_revision bigint)
returns table(data jsonb, revision bigint)
language plpgsql security invoker set search_path = ''
as $body$
declare
  v_uid uuid := (select auth.uid());
  v_data jsonb;
  v_revision bigint;
begin
  if v_uid is null or (select auth.jwt()->>'is_anonymous') = 'true' then
    raise exception 'Registered user required' using errcode = '28000';
  end if;
  if p_tool is null or p_tool !~ '^[A-Za-z0-9_-]{1,80}$'
    or p_data is null or jsonb_typeof(p_data) <> 'object'
    or octet_length(p_data::text) > 5000000
    or (p_expected_revision is not null and p_expected_revision < 1) then
    raise exception 'Invalid snapshot' using errcode = '22023';
  end if;
  if p_expected_revision is null then
    insert into toolya_test.user_data(user_id,tool,data,revision,updated_at)
    values(v_uid,p_tool,p_data,1,clock_timestamp()::timestamp without time zone)
    on conflict (user_id,tool) do nothing
    returning toolya_test.user_data.data,toolya_test.user_data.revision into v_data,v_revision;
  else
    update toolya_test.user_data as d
    set data=p_data,revision=d.revision+1,updated_at=clock_timestamp()::timestamp without time zone
    where d.user_id=v_uid and d.tool=p_tool and d.revision=p_expected_revision
    returning d.data,d.revision into v_data,v_revision;
  end if;
  if v_revision is null then
    raise exception 'Cloud revision conflict' using errcode='40001';
  end if;
  data:=v_data;
  revision:=v_revision;
  return next;
end;
$body$;
revoke all on function toolya_test.save_snapshot(text,jsonb,bigint) from public,anon,authenticated;

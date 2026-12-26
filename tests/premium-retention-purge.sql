-- Isolated PostgreSQL only. Requires real Ko-fi/pass migrations, synthetic auth
-- schema and installation of supabase/drafts/premium-retention-purge.sql
-- in the disposable database. Do not execute against production.
begin;
set local timezone = 'Europe/Paris';
insert into auth.users(id,email_confirmed_at,is_anonymous)
 values ('00000000-0000-0000-0000-000000000003',now(),false);
create temp table retention_cases(
 n integer primary key, label text, paid_at timestamptz, requested_at timestamptz,
 claimed boolean, reversed boolean, expected_challenge boolean, expected_mailbox boolean
) on commit drop;
-- One millisecond below each threshold, exact boundary, ancient evidence,
-- claimed/reversed exclusions, and a Paris DST change.
insert into retention_cases values
 (1,'challenge-before','2026-03-30 12:00Z','2026-03-30 11:50:00.001Z',false,false,false,false),
 (2,'challenge-boundary','2026-03-30 12:00Z','2026-03-30 11:50Z',false,false,true,false),
 (3,'digest-before','2026-03-01 12:00:00.001Z',null,false,false,false,false),
 (4,'digest-boundary','2026-03-01 12:00Z',null,false,false,false,true),
 (5,'ancient-evidence','2015-03-01 12:00Z','2015-03-01 12:00Z',false,false,true,true),
 (6,'claimed','2026-01-01 12:00Z',null,true,false,false,false),
 (7,'reversed','2026-01-01 12:00Z',null,false,true,false,false);
insert into public.toolya_kofi_payments(message_id,paid_at,payment_type,amount,currency)
 select 'retention-'||n,paid_at,'Shop Order',5,'EUR' from retention_cases;
insert into public.toolya_pass_orders(message_id,purchase,proof,months,mailbox,challenge,requested_at,account,claimed_at,reversed_at,reversal_ref)
 select 'retention-'||n,lpad(to_hex(n),64,'0'),repeat('b',64),1,repeat('c',64),
 case when requested_at is not null then repeat('d',64) end,requested_at,
 case when claimed then '00000000-0000-0000-0000-000000000003'::uuid end,
 case when claimed then paid_at end,case when reversed then paid_at end,case when reversed then 'fixture-refund' end
 from retention_cases;
insert into public.toolya_pass_adjustments(message_id,action,provider_ref)
 values ('retention-7','reverse','fixture-refund');
insert into public.toolya_claim_limits(account,started,attempts)
 values ('00000000-0000-0000-0000-000000000003',now(),2);
create temp table retention_before_payments as select * from public.toolya_kofi_payments;
create temp table retention_before_orders as select message_id,to_jsonb(o)-'challenge'-'mailbox' as invariant from public.toolya_pass_orders o;
create temp table retention_before_adjustments as select * from public.toolya_pass_adjustments;
create temp table retention_before_limits as select * from public.toolya_claim_limits;
do $$
begin
 assert not has_function_privilege('anon','public.toolya_premium_retention_purge(timestamptz)','execute');
 assert not has_function_privilege('authenticated','public.toolya_premium_retention_purge(timestamptz)','execute');
 assert has_function_privilege('service_role','public.toolya_premium_retention_purge(timestamptz)','execute');
end $$;
set local role service_role;
do $$
declare result jsonb;
begin
 result:=public.toolya_premium_retention_purge('2026-03-31 12:00Z');
 assert (result->>'challenges_cleared')::integer=2,'challenge threshold mismatch';
 assert (result->>'mailbox_digests_cleared')::integer=2,'digest threshold mismatch across DST';
 assert (result->>'protocol_rows_deleted')::integer=0,'no nonexistent protocol table should be touched';
 result:=public.toolya_premium_retention_purge('2026-03-31 12:00Z');
 assert (result->>'challenges_cleared')::integer=0 and (result->>'mailbox_digests_cleared')::integer=0,'second execution must be idempotent';
end $$;
reset role;
do $$
begin
 assert not exists(
  select 1 from retention_cases c join public.toolya_pass_orders o on o.message_id='retention-'||c.n
  where (c.requested_at is not null and ((o.challenge is null)<>c.expected_challenge))
   or ((o.mailbox is null)<>c.expected_mailbox)
 ),'retention changed fields outside exact eligibility boundary';
 assert (select count(*) from public.toolya_pass_orders)=7,'purchase evidence orders must remain';
 assert not exists(
  (select * from public.toolya_kofi_payments except select * from retention_before_payments)
  union all (select * from retention_before_payments except select * from public.toolya_kofi_payments)
 ),'payment evidence changed';
 assert not exists(
  (select message_id,to_jsonb(o)-'challenge'-'mailbox' from public.toolya_pass_orders o except select * from retention_before_orders)
  union all (select * from retention_before_orders except select message_id,to_jsonb(o)-'challenge'-'mailbox' from public.toolya_pass_orders o)
 ),'unrelated purchase evidence changed';
 assert not exists(
  (select * from public.toolya_pass_adjustments except select * from retention_before_adjustments)
  union all (select * from retention_before_adjustments except select * from public.toolya_pass_adjustments)
 ),'reversal trail changed';
 assert not exists(
  (select * from public.toolya_claim_limits except select * from retention_before_limits)
  union all (select * from retention_before_limits except select * from public.toolya_claim_limits)
 ),'active throttle state changed';
end $$;
rollback;

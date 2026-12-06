\set ON_ERROR_STOP on
\ir ../supabase/migrations/20261204150000_kofi_payments.sql
begin;

do $$
declare role_name text;
begin
  if not (select relrowsecurity from pg_class where oid = 'public.toolya_kofi_payments'::regclass) then
    raise exception 'Missing Ko-fi RLS';
  end if;
  foreach role_name in array array['anon', 'authenticated'] loop
    if has_table_privilege(role_name, 'public.toolya_kofi_payments', 'SELECT,INSERT,UPDATE,DELETE')
       or has_function_privilege(role_name, 'public.toolya_kofi_payment_report(date)', 'EXECUTE') then
      raise exception 'Unexpected Ko-fi access for %', role_name;
    end if;
  end loop;
  if has_table_privilege('service_role', 'public.toolya_kofi_payments', 'UPDATE,DELETE') then
    raise exception 'Ko-fi payments can be modified by the webhook';
  end if;
end $$;

set local role service_role;
insert into public.toolya_kofi_payments(message_id, paid_at, payment_type, amount, currency)
values
  ('first', '2026-11-30 23:00:00+00', 'Donation', '1.05', 'EUR'),
  ('second', '2026-12-12 10:00:00+00', 'Subscription', '2.10', 'EUR'),
  ('usd', '2026-12-12 10:00:00+00', 'Shop Order', '4.00', 'USD'),
  ('next-month', '2026-12-31 23:00:00+00', 'Commission', '10.99', 'EUR');
insert into public.toolya_kofi_payments(message_id, paid_at, payment_type, amount, currency)
values ('first', '2026-12-12 10:00:00+00', 'Donation', '999', 'EUR')
on conflict (message_id) do nothing;
insert into public.toolya_kofi_payments(message_id, paid_at, payment_type, amount, currency)
select 'paged-' || id, '2026-12-21 00:00:00+00', 'Donation', '0.01', 'EUR'
from generate_series(1, 31) as id;

do $$
declare report jsonb := public.toolya_kofi_payment_report('2026-12-01');
begin
  if (report->>'count')::int <> 34
     or jsonb_array_length(report->'payments') <> 30
     or report->'totals'->0->>'currency' <> 'EUR'
     or (report->'totals'->0->>'amount')::numeric <> 3.46
     or report->'totals'->1->>'currency' <> 'USD'
     or (report->'totals'->1->>'amount')::numeric <> 4
     or report->'payments'->0 ? 'message_id'
     or (report->>'lastReceivedAt') is null then
    raise exception 'Incorrect Ko-fi totals or report';
  end if;
  if (public.toolya_kofi_payment_report('2027-01-01')->>'count')::int <> 1
     or public.toolya_kofi_payment_report('2026-10-01')->'totals' <> '[]'::jsonb then
    raise exception 'Incorrect Ko-fi month boundaries or empty report';
  end if;
end $$;
rollback;

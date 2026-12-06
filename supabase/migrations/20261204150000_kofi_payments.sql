begin;

create table public.toolya_kofi_payments (
  message_id text primary key check (message_id ~ '^[A-Za-z0-9_-]{1,128}$'),
  paid_at timestamptz not null,
  received_at timestamptz not null default now(),
  payment_type text not null check (payment_type in ('Donation', 'Subscription', 'Shop Order', 'Commission', 'Other')),
  amount numeric(18,8) not null check (amount >= 0),
  currency text not null check (currency ~ '^[A-Z]{3}$')
);

alter table public.toolya_kofi_payments enable row level security;
revoke all on table public.toolya_kofi_payments from public, anon, authenticated, service_role;
grant insert, select on table public.toolya_kofi_payments to service_role;

create index toolya_kofi_payments_paid_at_idx on public.toolya_kofi_payments (paid_at desc, message_id);
create index toolya_kofi_payments_received_at_idx on public.toolya_kofi_payments (received_at);

create function public.toolya_kofi_payment_report(report_month date)
returns jsonb
language sql stable security invoker
set search_path = ''
as $$
  with month_payments as materialized (
    select message_id, paid_at, payment_type, amount, currency
    from public.toolya_kofi_payments
    where paid_at >= (report_month::timestamp at time zone 'Europe/Paris')
      and paid_at < ((report_month + interval '1 month') at time zone 'Europe/Paris')
  ),
  totals as (
    select currency, sum(amount)::text as amount
    from month_payments
    group by currency
  ),
  recent as (
    select message_id, paid_at, payment_type, amount::text as amount, currency
    from month_payments
    order by paid_at desc, message_id
    limit 30
  )
  select jsonb_build_object(
    'month', to_char(report_month, 'YYYY-MM'),
    'firstReceivedAt', (select min(received_at) from public.toolya_kofi_payments),
    'lastReceivedAt', (select max(received_at) from public.toolya_kofi_payments),
    'count', (select count(*) from month_payments),
    'totals', coalesce(
      (select jsonb_agg(to_jsonb(totals) order by currency) from totals), '[]'::jsonb
    ),
    'payments', coalesce(
      (select jsonb_agg(to_jsonb(recent) - 'message_id' order by paid_at desc, message_id) from recent), '[]'::jsonb
    )
  );
$$;

revoke all on function public.toolya_kofi_payment_report(date) from public, anon, authenticated;
grant execute on function public.toolya_kofi_payment_report(date) to service_role;

commit;

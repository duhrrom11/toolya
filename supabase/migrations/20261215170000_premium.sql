begin;
create table public.toolya_pass_orders (
  message_id text primary key references public.toolya_kofi_payments(message_id),
  purchase text unique not null check (purchase ~ '^[0-9a-f]{64}$'),
  proof text not null check (proof ~ '^[0-9a-f]{64}$'),
  months smallint not null check (months in (0,1,6,12)),
  account uuid references auth.users(id) on delete set null,
  claimed_at timestamptz,
  reversed_at timestamptz,
  reversal_ref text check (length(reversal_ref) between 1 and 100),
  check (account is null or claimed_at is not null),
  check ((reversed_at is null) = (reversal_ref is null))
);
create index toolya_pass_account on public.toolya_pass_orders(account) where reversed_at is null;
alter table public.toolya_pass_orders enable row level security;
revoke all on public.toolya_pass_orders from public, anon, authenticated, service_role;

-- Store finance entry and optional entitlement together. Retry never upgrades an older payment.
create function public.toolya_record_order(payment jsonb, pass_order jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare p public.toolya_kofi_payments;
begin
  if pass_order is not null then
    -- Provider retries may use a fresh message id for the same purchase.
    perform pg_advisory_xact_lock(hashtextextended(pass_order->>'purchase',0));
    if exists(select 1 from public.toolya_pass_orders where purchase=pass_order->>'purchase') then return; end if;
  end if;
  insert into public.toolya_kofi_payments(message_id,paid_at,payment_type,amount,currency)
    values (payment->>'message_id',(payment->>'paid_at')::timestamptz,payment->>'payment_type',
            (payment->>'amount')::numeric,payment->>'currency')
    on conflict (message_id) do nothing returning * into p;
  if not found or pass_order is null then return; end if;
  if p.payment_type <> 'Shop Order' or p.currency <> 'EUR' or
     p.amount is distinct from (case (pass_order->>'months')::int
       when 1 then 5 when 6 then 25 when 12 then 50 when 0 then 100 end) then
    raise exception 'Unexpected product';
  end if;
  insert into public.toolya_pass_orders(message_id,purchase,proof,months)
    values (p.message_id,pass_order->>'purchase',pass_order->>'proof',(pass_order->>'months')::int)
    on conflict (purchase) do nothing;
end $$;

-- A single counter per account, no buyer address or attempted reference.
create table public.toolya_claim_limits (
 account uuid primary key references auth.users(id) on delete cascade,
 started timestamptz not null, attempts smallint not null
);
alter table public.toolya_claim_limits enable row level security;
revoke all on public.toolya_claim_limits from public, anon, authenticated, service_role;

create function public.toolya_claim_order(buyer uuid, purchase_key text, proof_key text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from auth.users where id=buyer and email_confirmed_at is not null
      and not coalesce(is_anonymous,false) and deleted_at is null) then return false; end if;
  insert into public.toolya_claim_limits as l values(buyer,now(),1)
    on conflict(account) do update set
      started=case when l.started<=now()-interval '10 minutes' then now() else l.started end,
      attempts=case when l.started<=now()-interval '10 minutes' then 1 else l.attempts+1 end
    where l.attempts<10 or l.started<=now()-interval '10 minutes';
  if not found then return false; end if;
  update public.toolya_pass_orders set account=buyer, claimed_at=now()
    where purchase=purchase_key and proof=proof_key and reversed_at is null and claimed_at is null;
  return found or exists(select 1 from public.toolya_pass_orders where purchase=purchase_key
      and proof=proof_key and account=buyer and reversed_at is null);
end $$;

-- Only an operator following a verified payment-provider reversal can call this.
create function public.toolya_reverse_order(p_message text, provider_ref text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  update public.toolya_pass_orders set reversed_at=now(), reversal_ref=provider_ref
   where message_id=p_message and reversed_at is null;
  return found;
end $$;

-- Recompute in purchase order so delayed claims and reversals cannot double-credit time.
create function public.toolya_my_pass()
returns jsonb language plpgsql stable security definer set search_path = '' set timezone = 'UTC' as $$
declare finish timestamptz; entry record;
begin
  for entry in select p.paid_at, o.months from public.toolya_pass_orders o
    join public.toolya_kofi_payments p using (message_id)
    where o.account=auth.uid() and o.reversed_at is null and p.paid_at<=now()
    order by p.paid_at, o.purchase
  loop
    if entry.months=0 then
      return jsonb_build_object('active',true,'lifetime',true,'until',null);
    end if;
    finish := greatest(finish,entry.paid_at)+make_interval(months=>entry.months);
  end loop;
  return jsonb_build_object('active',coalesce(finish>now(),false),'lifetime',false,'until',finish);
end $$;
revoke all on function public.toolya_record_order(jsonb,jsonb), public.toolya_claim_order(uuid,text,text),
  public.toolya_reverse_order(text,text),public.toolya_my_pass() from public,anon,authenticated,service_role;
grant execute on function public.toolya_record_order(jsonb,jsonb),public.toolya_claim_order(uuid,text,text),
  public.toolya_reverse_order(text,text) to service_role;
grant execute on function public.toolya_my_pass() to authenticated;
commit;

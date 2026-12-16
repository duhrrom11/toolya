begin;
create table public.toolya_pass_orders (
  message_id text primary key references public.toolya_kofi_payments(message_id),
  purchase text unique not null check (purchase ~ '^[0-9a-f]{64}$'),
  mailbox text check (mailbox ~ '^[0-9a-f]{64}$'),
  challenge text check (challenge ~ '^[0-9a-f]{64}$'),
  requested_at timestamptz,
  proof text not null check (proof ~ '^[0-9a-f]{64}$'),
  months smallint not null check (months in (0,1,6,12)),
  account uuid references auth.users(id) on delete set null,
  claimed_at timestamptz,
  reversed_at timestamptz,
  reversal_ref text check (length(reversal_ref) between 1 and 100),
  check (account is null or claimed_at is not null),
  check ((reversed_at is null) = (reversal_ref is null))
);
create index toolya_pass_mailbox on public.toolya_pass_orders(mailbox) where mailbox is not null;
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
  insert into public.toolya_pass_orders(message_id,purchase,proof,months,mailbox)
    values (p.message_id,pass_order->>'purchase',pass_order->>'proof',(pass_order->>'months')::int,pass_order->>'mailbox')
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
  update public.toolya_pass_orders set account=buyer, claimed_at=now(), mailbox=null, challenge=null
    where purchase=purchase_key and proof=proof_key and reversed_at is null and claimed_at is null;
  return found or exists(select 1 from public.toolya_pass_orders where purchase=purchase_key
      and proof=proof_key and account=buyer and reversed_at is null);
end $$;

-- Clients never supply or receive mailbox digests or see other purchases.
create function public.toolya_pending_pass(address_key text)
returns text language sql stable security definer set search_path = '' as $$
  select coalesce((select case
      when p.paid_at < now()-interval '7 days' or p.paid_at > now() then 'review'
      when o.requested_at > now()-interval '10 minutes' and o.challenge is null then 'delivery_failed'
      when o.requested_at > now()-interval '10 minutes' then 'sent'
      else 'pending' end
    from public.toolya_pass_orders o join public.toolya_kofi_payments p using (message_id)
    where o.mailbox=address_key and o.claimed_at is null and o.reversed_at is null
    order by (p.paid_at between now()-interval '7 days' and now()) desc,p.paid_at,o.purchase
    limit 1),'none')
$$;
revoke all on function public.toolya_pending_pass(text) from public,anon,authenticated;
grant execute on function public.toolya_pending_pass(text) to service_role;

-- Issuance is server-only and restricted to a confirmed, signed-in mailbox.
create function public.toolya_pass_code(buyer uuid, address_key text, code_key text, issue boolean)
returns boolean language plpgsql security definer set search_path = '' as $$
declare item public.toolya_pass_orders;
begin
  if code_key is null or code_key !~ '^[0-9a-f]{64}$' or not exists
    (select 1 from auth.users where id=buyer and email_confirmed_at is not null
      and not coalesce(is_anonymous,false) and deleted_at is null) then return false; end if;
  select o.* into item from public.toolya_pass_orders o
    join public.toolya_kofi_payments p using(message_id)
    where o.mailbox=address_key and o.claimed_at is null and o.reversed_at is null
      and p.paid_at between now()-interval '7 days' and now()
    order by p.paid_at,o.purchase limit 1 for update of o;
  if not found then return false; end if;
  if issue then
    if item.requested_at > now()-interval '10 minutes' then return false; end if;
    update public.toolya_pass_orders set requested_at=now(),challenge=code_key
      where message_id=item.message_id;
    return true;
  end if;
  if item.challenge is null or item.requested_at is null or
     item.requested_at<=now()-interval '10 minutes' then return false; end if;
  -- A wrong code must never match another order or bypass the account throttle.
  if item.challenge<>code_key then
    perform public.toolya_claim_order(buyer, null, null);
    return false;
  end if;
  return public.toolya_claim_order(buyer,item.purchase,item.proof);
end $$;
revoke all on function public.toolya_pass_code(uuid,text,text,boolean) from public,anon,authenticated;
grant execute on function public.toolya_pass_code(uuid,text,text,boolean) to service_role;

-- Only cancel this specific failed attempt. Keep the resend limit even on timeout.
create function public.toolya_pass_delivery_failed(address_key text, code_key text)
returns void language sql security definer set search_path = '' as $$
  update public.toolya_pass_orders set challenge=null
    where mailbox=address_key and challenge=code_key
      and claimed_at is null and reversed_at is null
$$;
revoke all on function public.toolya_pass_delivery_failed(text,text) from public,anon,authenticated;
grant execute on function public.toolya_pass_delivery_failed(text,text) to service_role;

-- Operator reconciliation. Unmatched rows may simply be ordinary shop products.
create function public.toolya_pass_review()
returns table(reference text, purchased timestamptz, amount numeric, currency text, state text)
language sql stable security definer set search_path = '' as $$
 select p.message_id,p.paid_at,p.amount,p.currency,
   case when o.message_id is null then 'unmatched'
        when p.paid_at < now()-interval '7 days' then 'manual'
        when o.requested_at > now()-interval '10 minutes' and o.challenge is null then 'delivery_failed'
        when o.requested_at > now()-interval '10 minutes' then 'code_requested'
        else 'pending' end
 from public.toolya_kofi_payments p left join public.toolya_pass_orders o using(message_id)
 where p.payment_type='Shop Order' and o.claimed_at is null and o.reversed_at is null
 order by p.paid_at desc,p.message_id
$$;
revoke all on function public.toolya_pass_review() from public,anon,authenticated;
grant execute on function public.toolya_pass_review() to service_role;

-- Operator-only audit. Use opaque provider case IDs, never addresses or instructions.
create table public.toolya_pass_adjustments (
  event_id bigint generated always as identity primary key,
  message_id text not null references public.toolya_pass_orders(message_id),
  action text not null check(action in ('reverse','restore','partial_review')),
  provider_ref text not null check(provider_ref ~ '^[A-Za-z0-9._:-]{1,100}$'),
  recorded_at timestamptz not null default now(),
  unique(action,provider_ref)
);
alter table public.toolya_pass_adjustments enable row level security;
revoke all on public.toolya_pass_adjustments from public,anon,authenticated,service_role;

create function public.toolya_adjust_pass(p_message text, p_action text, p_ref text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare item public.toolya_pass_orders;
begin
  if p_action is null or p_action not in ('reverse','restore','partial_review') or
     p_ref is null or p_ref !~ '^[A-Za-z0-9._:-]{1,100}$' then return false; end if;
  select * into item from public.toolya_pass_orders where message_id=p_message for update;
  if not found or (p_action='reverse' and item.reversed_at is not null) or
     (p_action='restore' and (item.reversed_at is null or item.account is null)) then return false; end if;
  insert into public.toolya_pass_adjustments(message_id,action,provider_ref)
    values(p_message,p_action,p_ref) on conflict(action,provider_ref) do nothing;
  if not found then return false; end if;
  if p_action='reverse' then
    update public.toolya_pass_orders set mailbox=null,challenge=null,reversed_at=now(),reversal_ref=p_ref
      where message_id=p_message;
  elsif p_action='restore' then
    -- Restore only the original account and dates. Never issue another pass.
    update public.toolya_pass_orders set reversed_at=null,reversal_ref=null where message_id=p_message;
  end if;
  return true;
end $$;
revoke all on function public.toolya_adjust_pass(text,text,text) from public,anon,authenticated;
grant execute on function public.toolya_adjust_pass(text,text,text) to service_role;
create function public.toolya_reverse_order(p_message text, provider_ref text)
returns boolean language sql security definer set search_path = '' as $$
  select public.toolya_adjust_pass(p_message,'reverse',provider_ref)
$$;

-- Recompute in purchase order so delayed claims and reversals cannot double-credit time.
create function public.toolya_my_pass()
returns jsonb language plpgsql stable security definer set search_path = '' set timezone = 'UTC' as $$
declare finish timestamptz; anchor_at timestamptz; term_months integer; entry record;
begin
  for entry in select p.paid_at, o.months from public.toolya_pass_orders o
    join public.toolya_kofi_payments p using (message_id)
    join auth.users u on u.id=o.account
    where o.account=auth.uid() and o.reversed_at is null and p.paid_at<=now()
      and u.deleted_at is null and u.email_confirmed_at is not null and not coalesce(u.is_anonymous,false)
    order by p.paid_at, o.purchase
  loop
    if entry.months=0 then
      return jsonb_build_object('active',true,'lifetime',true,'until',null);
    end if;
    -- A short month clamps that boundary only. A gap starts a new term.
    if finish is null or entry.paid_at > finish then
      anchor_at := entry.paid_at;
      term_months := 0;
    end if;
    term_months := term_months + entry.months;
    finish := anchor_at + make_interval(months=>term_months);
  end loop;
  return jsonb_build_object('active',coalesce(finish>now(),false),'lifetime',false,'until',finish);
end $$;
revoke all on function public.toolya_record_order(jsonb,jsonb), public.toolya_claim_order(uuid,text,text),
  public.toolya_reverse_order(text,text),public.toolya_my_pass() from public,anon,authenticated,service_role;
grant execute on function public.toolya_record_order(jsonb,jsonb),public.toolya_claim_order(uuid,text,text),
  public.toolya_reverse_order(text,text) to service_role;
grant execute on function public.toolya_my_pass() to authenticated;
commit;

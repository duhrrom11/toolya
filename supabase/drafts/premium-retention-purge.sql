-- REVIEW DRAFT ONLY. Not a migration; never run automatically on hosting.
-- Implements the retention periods approved by Romi on 2026-12-19
-- (Knowledge Hub, Toolya-Marketing commit 2594b68) as an isolated draft:
--   * Claim-code challenges: cleared 24 hours after the code expires.
--     Code validity on this branch is 10 minutes (toolya_pass_code and the
--     mail text both enforce/say 10 minutes; Romi confirmed the corrected
--     10-minute duration in DECISIONS.md on 2026-12-19). The purge counts
--     24 h from the actual expiry; this draft does not change code validity.
--   * Mailbox digests (toolya_pass_orders.mailbox): cleared 30 days after
--     payment for orders that were never claimed and never reversed.
--   * Error/support protocols (90 days): NO such table exists in the
--     premium schema on this branch -- nothing is implemented for this part
--     and no table is invented here. Deliberately NOT treated as protocols:
--     toolya_pass_adjustments is the reversal audit trail belonging to the
--     purchase evidence, and toolya_claim_limits is live throttle state.
--   * Purchase evidence is NEVER touched: no row of toolya_kofi_payments or
--     toolya_pass_orders is deleted (10-year retention). The purge only
--     clears the two claim fields above. User tool data is never touched.
-- The pilot stays disabled; this file changes nothing until a separately
-- reviewed migration adopts it. Run only in a disposable database first.
begin;
do $guard$
begin
  if to_regclass('public.toolya_pass_orders') is null
     or to_regclass('public.toolya_kofi_payments') is null then
    raise exception 'premium tables must already exist';
  end if;
end
$guard$;

-- Server-only purge. Returns how many fields were cleared per category.
-- Clearing mirrors what claim/reversal already do (set the field to null);
-- requested_at is kept on purpose: it carries no personal data and the
-- pending/review state logic derives its answers from it.
create function public.toolya_premium_retention_purge(p_now timestamptz default now())
-- Pin UTC: calendar-day arithmetic must not drift by one hour over DST.
returns jsonb language plpgsql security definer set search_path = '' set timezone = 'UTC' as $$
declare cleared_challenges integer; cleared_mailboxes integer;
begin
  -- Challenges: expiry = requested_at + 10 minutes (see toolya_pass_code);
  -- clear once expiry + 24 hours has passed.
  update public.toolya_pass_orders set challenge=null
   where challenge is not null and requested_at is not null
     and requested_at + interval '10 minutes' + interval '24 hours' <= p_now;
  get diagnostics cleared_challenges = row_count;

  -- Mailbox digests: the code-claim window is 7 days, so after 30 days the
  -- digest has no claim purpose left. Operator review works via message_id
  -- and does not need the mailbox digest. Claimed/reversed orders already
  -- have mailbox = null; the predicates keep that invariant explicit.
  update public.toolya_pass_orders o set mailbox=null
    from public.toolya_kofi_payments p
   where p.message_id=o.message_id
     and o.mailbox is not null and o.claimed_at is null and o.reversed_at is null
     and p.paid_at + interval '30 days' <= p_now;
  get diagnostics cleared_mailboxes = row_count;

  return jsonb_build_object(
    'challenges_cleared', cleared_challenges,
    'mailbox_digests_cleared', cleared_mailboxes,
    'protocol_rows_deleted', 0,
    'protocol_note', 'no error/support protocol table exists in the premium schema');
end $$;
revoke all on function public.toolya_premium_retention_purge(timestamptz)
  from public, anon, authenticated, service_role;
grant execute on function public.toolya_premium_retention_purge(timestamptz) to service_role;
commit;

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  planRetentionPurge, CODE_VALIDITY_MS, CHALLENGE_RETENTION_MS,
  MAILBOX_DIGEST_RETENTION_MS, PROTOCOL_RETENTION_MS, PROTOCOL_TABLE,
} from '../supabase/drafts/premium-retention-purge.mjs';

// Synthetic data only. These Node tests pin the reference logic in
// premium-retention-purge.mjs, which mirrors the SQL predicates exactly,
// plus static checks that the SQL draft keeps the same thresholds and
// never deletes purchase evidence. The separate premium-retention-purge.sql
// fixture verifies the real SQL against a disposable PostgreSQL database.
const NOW = '2026-12-19T12:00:00Z';
const iso = ms => new Date(Date.parse(NOW) + ms).toISOString();
const H = 60 * 60 * 1000, D = 24 * H;
const base = { messageId: 'synthetic', paidAt: iso(-40 * D), requestedAt: null,
  challenge: null, mailbox: null, claimedAt: null, reversedAt: null };

test('approved thresholds are the exported constants', () => {
  assert.equal(CODE_VALIDITY_MS, 10 * 60 * 1000); // as enforced by toolya_pass_code
  assert.equal(CHALLENGE_RETENTION_MS, 24 * H);
  assert.equal(MAILBOX_DIGEST_RETENTION_MS, 30 * D);
  assert.equal(PROTOCOL_RETENTION_MS, 90 * D);
  assert.equal(PROTOCOL_TABLE, null); // no error/support protocol table exists
});

test('challenge is cleared only 24 h after expiry, boundary inclusive', () => {
  const expiryPlus24 = -CODE_VALIDITY_MS - CHALLENGE_RETENTION_MS;
  const rows = [
    { ...base, messageId: 'still-valid', requestedAt: iso(-5 * 60 * 1000), challenge: 'a'.repeat(64) },
    { ...base, messageId: 'expired-recently', requestedAt: iso(-CODE_VALIDITY_MS - 1 * H), challenge: 'b'.repeat(64) },
    { ...base, messageId: 'one-ms-before', requestedAt: iso(expiryPlus24 + 1), challenge: 'c'.repeat(64) },
    { ...base, messageId: 'exactly-at', requestedAt: iso(expiryPlus24), challenge: 'd'.repeat(64) },
    { ...base, messageId: 'long-past', requestedAt: iso(-9 * D), challenge: 'e'.repeat(64) },
    { ...base, messageId: 'no-challenge', requestedAt: iso(-9 * D), challenge: null },
    { ...base, messageId: 'no-request', requestedAt: null, challenge: 'f'.repeat(64) },
  ];
  assert.deepEqual(planRetentionPurge(rows, NOW),
    { clearChallenge: ['exactly-at', 'long-past'], clearMailbox: [] });
});

test('mailbox digest is cleared 30 days after payment, unclaimed only', () => {
  const rows = [
    { ...base, messageId: 'young', paidAt: iso(-29 * D), mailbox: 'a'.repeat(64) },
    { ...base, messageId: 'one-ms-before', paidAt: iso(-30 * D + 1), mailbox: 'b'.repeat(64) },
    { ...base, messageId: 'exactly-30d', paidAt: iso(-30 * D), mailbox: 'c'.repeat(64) },
    { ...base, messageId: 'old-unclaimed', paidAt: iso(-90 * D), mailbox: 'd'.repeat(64) },
    { ...base, messageId: 'old-claimed', paidAt: iso(-90 * D), mailbox: 'e'.repeat(64), claimedAt: iso(-80 * D) },
    { ...base, messageId: 'old-reversed', paidAt: iso(-90 * D), mailbox: 'f'.repeat(64), reversedAt: iso(-80 * D) },
    { ...base, messageId: 'no-mailbox', paidAt: iso(-90 * D), mailbox: null },
  ];
  assert.deepEqual(planRetentionPurge(rows, NOW),
    { clearChallenge: [], clearMailbox: ['exactly-30d', 'old-unclaimed'] });
});

test('planner never deletes rows or touches purchase evidence', () => {
  const rows = [{ ...base, messageId: 'ancient', paidAt: iso(-4000 * D),
    requestedAt: iso(-4000 * D), challenge: 'a'.repeat(64), mailbox: 'b'.repeat(64) }];
  const plan = planRetentionPurge(rows, NOW);
  assert.deepEqual(Object.keys(plan).sort(), ['clearChallenge', 'clearMailbox']);
  assert.deepEqual(plan, { clearChallenge: ['ancient'], clearMailbox: ['ancient'] });
});

test('SQL draft carries the same thresholds and no destructive statements', () => {
  const sql = readFileSync(new URL('../supabase/drafts/premium-retention-purge.sql', import.meta.url), 'utf8');
  assert.match(sql, /REVIEW DRAFT ONLY/);
  assert.match(sql, /interval '10 minutes' \+ interval '24 hours'/);
  assert.match(sql, /interval '30 days'/);
  assert.match(sql, /set timezone = 'UTC'/i);
  assert.match(sql, /no error\/support protocol table exists/);
  assert.match(sql, /grant execute on function public\.toolya_premium_retention_purge\(timestamptz\) to service_role/);
  assert.doesNotMatch(sql, /delete\s+from/i);
  assert.doesNotMatch(sql, /truncate/i);
  // Purchase evidence and the reversal audit are explicitly out of scope.
  assert.match(sql, /toolya_kofi_payments or\s*\n--\s*toolya_pass_orders is deleted/);
  assert.match(sql, /toolya_pass_adjustments is the reversal audit trail/);
});

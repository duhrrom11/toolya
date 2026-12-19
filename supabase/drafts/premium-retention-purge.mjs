// REFERENCE LOGIC ONLY -- mirrors supabase/drafts/premium-retention-purge.sql
// predicate for predicate so the approved thresholds can be tested in Node
// without a database. It is not wired into any function or job and deletes
// nothing; the SQL draft is the artefact a reviewed migration would adopt.
//
// Retention approved by Romi on 2026-12-19 (Hub commit 2594b68):
//   challenges: cleared 24 h after code expiry (code validity is 10 minutes
//     on this branch; the decision text says 15 minutes -- see SQL header);
//   mailbox digests: cleared 30 days after payment, unclaimed orders only;
//   error/support protocols: 90 days -- no such table exists in the premium
//     schema, so this planner never emits a protocol action;
//   purchase evidence (10 years) and user tool data: never touched. The
//     planner only ever clears fields on an order row, never deletes a row.

export const CODE_VALIDITY_MS = 10 * 60 * 1000;
export const CHALLENGE_RETENTION_MS = 24 * 60 * 60 * 1000;
export const MAILBOX_DIGEST_RETENTION_MS = 30 * 24 * 60 * 60 * 1000;
export const PROTOCOL_RETENTION_MS = 90 * 24 * 60 * 60 * 1000;
export const PROTOCOL_TABLE = null; // none exists in the premium schema

const ts = value => (value == null ? null : Date.parse(value));

// rows: synthetic/pass-order shaped objects
// { messageId, paidAt, requestedAt, challenge, mailbox, claimedAt, reversedAt }
// with ISO timestamps or null. Returns { clearChallenge: [messageId...],
// clearMailbox: [messageId...] } in input order.
export function planRetentionPurge(rows, now) {
  const at = ts(now);
  const clearChallenge = [], clearMailbox = [];
  for (const row of rows) {
    if (row.challenge != null && row.requestedAt != null &&
        ts(row.requestedAt) + CODE_VALIDITY_MS + CHALLENGE_RETENTION_MS <= at)
      clearChallenge.push(row.messageId);
    if (row.mailbox != null && row.claimedAt == null && row.reversedAt == null &&
        ts(row.paidAt) + MAILBOX_DIGEST_RETENTION_MS <= at)
      clearMailbox.push(row.messageId);
  }
  return { clearChallenge, clearMailbox };
}

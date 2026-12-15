# Premium pilot · staged only

The production finance receiver is independent of the pilot. Keep TOOLYA_PASSES_ENABLED unset and pilot.enabled false until the real provider contract is checked. The public application contains no paid files. Do not put personal exports or Ko-fi secrets in this repository.

## Verification before rollout

1. The provider example includes an internal transaction ID. Buyers need no access to it. Require a verified Toolya session, a matching signed purchase-mailbox digest and an explicit, single-use 12-character code sent to that same mailbox. No client-supplied recipient. Only issue codes for orders up to seven days old. One issuance per order every ten minutes including failed sends. Ten confirmation attempts per account per ten minutes. Handle missing orders, older purchases, address changes and delayed delivery manually without asking anyone for a code. Test BREVO_API_KEY and TOOLYA_PASS_FROM with a controlled inbox and quota review before enabling TOOLYA_PASS_MAIL=true. Reserve capacity for emergency mail. No SMTP test with live recipients by default. Check gateway limits and purge expired mailbox hashes before rollout. The SQL review function is service-only and reports pending and unmatched shop events for operator reconciliation, including non-pass products. Never auto-grant from these rows.
2. Run tests/premium-orders.sql on an isolated PostgreSQL with synthetic auth.users and auth.uid() after the existing Ko-fi and new pass migrations. Test roles, replay, month boundaries and refund recomputation. Review the user-deletion retention policy. Never put real payment data in tests.
3. Configure an independent high-entropy TOOLYA_RECEIPT_KEY via protected secret storage. Retain the old key for outstanding purchases during any planned key change. TOOLYA_PASS_PRODUCTS is a JSON map of approved product codes to calendar months (0 denotes permanent). Currency EUR. Non-exact totals, multiple lines and non-Shop payments receive no pass. Reconcile unmatched shop purchases with the provider. No live purchase tests without approval.
4. Use a private premium-private storage bucket without direct client access. Verify all storage policies including broad policies and negative anonymous tests. Upload reviewed ZIPs as tool slug plus .zip. Confirm checksums. TOOLYA_RELEASED_DOWNLOADS is a comma-separated allowlist with no spaces. The download function checks the caller's own status and never receives a user-controlled file path.
5. Configure the pilot catalog in shared/toolya/premium.mjs only with live verified products, approved prices and available downloads. Test the deployment on an isolated origin with its exact allowed origin, auth, role separation, expired sessions and no public links. Verify Supabase SDK response format and Deno type checks. Check shop terms, account binding, retention, charges, product scope and hosting before live activation. Enable the backend first and the UI last. Set data-toolya-pass on the html element of each reviewed /tools/<slug>/index.html separately. Do not enroll guest, public, handover, beneficiary or print routes. Confirm the settings surface is connected and the canonical route matches before enrollment.
6. Reconcile each refund manually with the provider. Use the service-only reversal RPC only for a verified full reversal. Review partial reversals manually. A revoked order remains revoked on replay. Durations use UTC calendar months from payment or the previous later expiry. Extensions on an already permanent account need operator review. Do not erase the finance ledger on rollback.
7. For incidents stop new sales and switch off new claims. Preserve delivery for existing purchases unless security requires suspending the affected file. Review failed or unmatched payments before resuming. Keep all existing basic, emergency and beneficiary flows independent of premium.

## Isolated checks

- node --test --test-concurrency=1 tests/ai/*.test.cjs tests/dashboard-kofi-webhook.test.cjs tests/premium-orders.test.mjs
- CHROME_PATH=/path/to/chromium node tests/premium-panel.cjs
- tests/premium-orders.sql runs only in an empty test database. It rolls back all synthetic records.

The panel test uses a mock client and a synthetic archive. It does not certify checkout, the hosted service, actual recipients or external deployment.

## Optional inline mobile plans

The protected archive and inline plan have independent release lists. Leave TOOLYA_RELEASED_PLANS empty until approval. For each reviewed plan, place the exact UTF-8 bytes at <slug>.html in the private bucket. Pin their SHA-256 as pilot.plans[slug] in the reviewed client release. The account page opens its own plan in a sandbox without same-origin privileges, account access or automatic transfer of records. Users must save before closing. On logout the viewer is removed immediately. Keep the existing estate CSP intact. Estate is download-only. Do not add a frame exception.

Run tests/premium-panel.cjs with TOOLYA_TEST_PLANS pointing to the private Tools folder to validate all eleven plans at 320px. Without it, a synthetic document tests integrity rejection, account isolation and sign-out. No private HTML files belong in the repository.

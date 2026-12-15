# Premium pilot · staged only

The production finance receiver is independent of the pilot. Keep TOOLYA_PASSES_ENABLED unset and pilot.enabled false until the real provider contract is checked. The public application contains no paid files. Do not put personal exports or Ko-fi secrets in this repository.

## Verification before rollout

1. Confirm with a synthetic Ko-fi Shop event that the actual buyer receipt exposes the exact kofi_transaction_id and that the payload contains quantity, direct_link_code and is_subscription_payment as expected. If a buyer cannot access this reference, stop self-service rollout and replace it with a single-use verified purchase-address flow. Never accept a display name, comment, client price or email alone. Mismatches require manual verification. The database caps claims at ten per account in ten minutes. Verify gateway throttling before exposure.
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

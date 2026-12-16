# Premium pilot · staged only

The production finance receiver is independent of the pilot. Keep TOOLYA_PASSES_ENABLED unset and pilot.enabled false until the real provider contract is checked. The public application contains no paid files. Do not put personal exports or Ko-fi secrets in this repository.

## Verification before rollout

1. The provider example includes an internal transaction ID. Buyers need no access to it. Require a verified Toolya session, a matching signed purchase-mailbox digest and an explicit, single-use 12-character code sent to that same mailbox. No client-supplied recipient. Only issue codes for orders up to seven days old. One issuance per order every ten minutes including failed sends. Ten confirmation attempts per account per ten minutes. Handle missing orders, older purchases, address changes and delayed delivery manually without asking anyone for a code. Test BREVO_API_KEY and TOOLYA_PASS_FROM with a controlled inbox and quota review before enabling TOOLYA_PASS_MAIL=true. Reserve capacity for emergency mail. No SMTP test with live recipients by default. Check gateway limits and purge expired mailbox hashes before rollout. The SQL review function is service-only and reports pending and unmatched shop events for operator reconciliation, including non-pass products. Never auto-grant from these rows.
2. Run tests/premium-orders.sql on an isolated PostgreSQL with synthetic auth.users and auth.uid() after the existing Ko-fi and new pass migrations. Test roles, replay, month boundaries and refund recomputation. Review the user-deletion retention policy. Never put real payment data in tests.
3. Configure an independent high-entropy TOOLYA_RECEIPT_KEY via protected secret storage. Retain the old key for outstanding purchases during any planned key change. TOOLYA_PASS_PRODUCTS is a JSON map of approved product codes to calendar months (0 denotes permanent). Currency EUR. Non-exact totals, multiple lines and non-Shop payments receive no pass. Reconcile unmatched shop purchases with the provider. No live purchase tests without approval.
4. Use a private premium-private storage bucket without direct client access. Verify all storage policies including broad policies and negative anonymous tests. Upload reviewed ZIPs as tool slug plus .zip. Confirm checksums. TOOLYA_RELEASED_DOWNLOADS is a comma-separated allowlist with no spaces. The download function checks the caller's own status and never receives a user-controlled file path.
5. Keep TOOLYA_PASS_SALES unset until shop items and delivery are verified. The verified session requests the catalog from premium-claim. It shares TOOLYA_PASS_PRODUCTS with the webhook. Missing mail configuration, pending purchases, manual reviews and status errors suppress offers. Switch sales off independently of claim processing and pause the actual Ko-fi listings to stop external purchases. Set only reviewed downloads and plans in shared/toolya/premium.mjs. Test the deployment on an isolated origin with its exact allowed origin, auth, role separation, expired sessions and no public links. Verify Supabase SDK response format and Deno type checks. Check shop terms, account binding, retention, charges, product scope and hosting before live activation. Enable the backend first and the UI last. Set data-toolya-pass on the html element of each reviewed /tools/<slug>/index.html separately. Do not enroll guest, public, handover, beneficiary or print routes. Confirm the settings surface is connected and the canonical route matches before enrollment.
6. Reconcile each refund manually with the provider. Use the service-only reversal RPC only for a verified full reversal. Log partial cases using toolya_adjust_pass with partial_review without changing access. After verified reversal cancellation, restore only an already linked original account with restore and a new opaque case ID. These operations only change Toolya entitlements. No funds are transferred. Unlinked reversals require manual review. A revoked order remains revoked on replay. Durations use UTC calendar months from payment or the previous later expiry. Extensions on an already permanent account need operator review. Do not erase the finance ledger on rollback.
7. For incidents stop new sales and switch off new claims. Preserve delivery for existing purchases unless security requires suspending the affected file. Review failed or unmatched payments before resuming. Keep all existing basic, emergency and beneficiary flows independent of premium.

## Hosted storage preflight (metadata only)

Check the exact environment against the deployment inventory before using this query. It reads schema metadata and the existence/public flag of the one intended bucket; it never lists objects or customer records.

```sql
SELECT
  (SELECT count(*) FROM storage.buckets WHERE id = 'premium-private') AS bucket_count,
  (SELECT bool_or(public) FROM storage.buckets WHERE id = 'premium-private') AS bucket_public,
  (SELECT relrowsecurity FROM pg_class WHERE oid = 'storage.objects'::regclass) AS storage_rls,
  (SELECT coalesce(json_agg(json_build_object(
    'name', policyname, 'roles', roles, 'operation', cmd,
    'mode', permissive, 'using', qual, 'check', with_check
  ) ORDER BY policyname), '[]'::json)
   FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects') AS policy_metadata;
```

- Stop release unless the bucket exists once, its public flag is false, and object RLS is enabled.
- Review every applicable policy, including PUBLIC and inherited roles. No direct client read, signed-link creation, listing, upload, update or delete may be authorized for this bucket. A policy for another bucket is acceptable only if its predicate cannot apply here; ambiguous policies block release until reviewed.
- A clean metadata result is not a hosted delivery test. In a separately approved isolated environment, use only a synthetic non-secret file and test accounts to verify ordinary client access is denied and the authorized Edge path returns exactly the fixture bytes. Repeat expiry, reversal and no-pass checks on that path. Keep hosted tests and configuration changes out of production.
- Verify the production metadata again after authorized provisioning, then compare deployed configuration and reviewed file digests before activating the pilot. Do not copy test accounts or fixtures into production. See [Supabase bucket fundamentals](https://supabase.com/docs/guides/storage/buckets/fundamentals) and [storage access control](https://supabase.com/docs/guides/storage/security/access-control).

## Isolated checks

- node --test --test-concurrency=1 tests/ai/*.test.cjs tests/dashboard-kofi-webhook.test.cjs tests/premium-orders.test.mjs
- CHROME_PATH=/path/to/chromium node tests/premium-panel.cjs
- tests/premium-orders.sql runs only in an empty test database. It rolls back all synthetic records.

The panel test uses a mock client and a synthetic archive. It does not certify checkout, the hosted service, actual recipients or external deployment.

## Optional inline mobile plans

The protected archive and inline plan have independent release lists. Leave TOOLYA_RELEASED_PLANS empty until approval. For each reviewed plan, place the exact UTF-8 bytes at <slug>.html in the private bucket. Pin their SHA-256 as pilot.plans[slug] in the reviewed client release. The account page opens its own plan in a sandbox without same-origin privileges, account access or automatic transfer of records. Users must save before closing. On logout the viewer is removed immediately. Keep the existing estate CSP intact. Estate is download-only. Do not add a frame exception. The estate owner page is enrolled in the disabled pilot; beneficiary, handover and print routes remain unenrolled. The family folder ZIP is delivered only after a verified account and an active pass. The isolated owner-route check (`node tests/security/estate-premium-entry.cjs`) checks disabled state, ZIP-only delivery, expired access and route separation. This does not grant access to vault records, change the estate CSP, or release a real archive.

Run tests/premium-panel.cjs with TOOLYA_TEST_PLANS pointing to the private Tools folder to validate all eleven plans at 320px. Without it, a synthetic document tests integrity rejection, account isolation and sign-out. No private HTML files belong in the repository.

## Repeatable offline order test

Install @electric-sql/pglite@0.6.3 in an isolated test directory outside the web root and set NODE_PATH to its node_modules directory. Run node tests/premium-integration.mjs from the repository root. This creates four disposable databases and uses a simulated mail transport. The default mapping is fictional. TOOLYA_TEST_CATALOG may contain the four-code JSON mapping in a private local test. TOOLYA_TEST_PLANS optionally points to reviewed offline files. TOOLYA_TEST_ZIPS optionally points to a private fixture folder containing all twelve reviewed ZIP archives. For each duration the offline test compares twelve archives and eleven mobile plans byte for byte. It checks denial for other accounts, expired terms and refunds before file access. Estate HTML stays excluded. This still does not verify a hosted bucket, provider or payment. Never commit those inputs or enable a real webhook for this test.

## Budget preview (disabled pilot)

The budget pass offers a standalone plan and a separate read-only preview. The preview checks the reviewed download, active pass and current budget session before reading local entries. No budget data goes to the downloaded document. The user supplies a combined current balance including posted transactions through today. Transfers are excluded. Review unlinked equal amounts, overdue bills, future bookings and scheduled payments. Income is opt-in. The next payday defaults to the stored monthly date and can move within 35 days without changing saved settings. Same-day expenses precede income. If the reserve is already breached without the purchase, the preview reports that gap separately.

Run node --test tests/budget/payday.test.mjs and node tests/budget/payday-browser.cjs with Playwright and CHROME_PATH. Browser coverage uses synthetic accounts and a mocked entitlement only. The client projection is not a security boundary. Server enforcement remains required for paid files. No live payment or real account acceptance is implied.

## Local moving checks and estate rehearsal

The arrival tally is temporary. A box observed at an incorrect destination stays outstanding, even after an earlier correct check; this revokes the affected group's receipt. Receipt confirmation is a distinct, reversible local action, not an authenticated delivery receipt. Misroute history remains visible separately from active warnings. Each imported missing accessory line can be checked or reopened independently, including duplicate names. A replacement file clears prior checks. No change to a loan, account data or helper export is made.

The estate rehearsal reports how many of the four test steps both people have confirmed. Only open steps are retried; restart clears progress. It tests a fictional envelope, not actual access, emergency delivery or beneficiary permissions. The existing premium panel browser regression covers both locales, including account sign-out.

## Available funds and combined pet-care checklist

The payday preview keeps the entered or explicitly accepted account total, the portion not available for spending, and the planned reserve separate. The unavailable portion must be nonnegative and already included in the opening total. Subtraction is cent-exact; a negative effective balance remains visible. Both purchase limit and suggested later dates use that effective balance. No saved account, reserve, or booking is changed.

The pet-care preview can explicitly collect several pet plans into one offline checklist. Re-adding a pet replaces only its plan; removing it does not change any records. The combined preview counts completed tasks and outstanding assignments, including unassigned tasks. The file contains only selected pet names, routines, dates, agreed helper A/B labels and any newly entered notes, never account IDs, diary text, medications, contacts or photos. Its count is the state at creation, not live synchronization. Verify the source snapshot for every collected pet before export. Separate copies do not synchronize and no checkmark is persisted. Keep all clinical and emergency workflows unchanged.

## Backstudio geometry and WG next-month swap preview

Backstudio can explicitly attach a geometric fill-volume comparison to a private trial card. Compare round or rectangular pans, fill heights and 1–12 equal-size layers per pan using cm or inches. Changing units converts the entered dimensions; the ratio is not a weight, recipe adaptation, baking-time or doneness recommendation. Invalid included geometry blocks the export; the existing single-variable trial plan stays independent. Temporary entries are separate per recipe and the generated file excludes stored recipe text and notes.

The WG task-swap preview optionally compares the coming calendar month with separately entered counts (0–99) and durations in whole minutes. Zero counts are intentional; both blank means single-swap preview only. The monthly change subtracts each person's original total from their hypothetical new total, without writing assignments, creating repeats or changing saved group data. A stale group or changed task list invalidates the preview.

Focused regression cases: 20 → 24 cm at equal height/layers gives 1.44; 60 versus 15 minutes gives −45/+45 per swap and −180/+180 for four occurrences each. Unit tests cover invalid geometry, unequal counts, zero occurrences and independent trial values. German/English isolated browser tests cover opt-in export, recipe switch, unit conversion and no mutation; actual tool-route tests also check 320px layout. Human baking and household trials remain open.

## Anonymous gift plan and actual invoice reconciliation

The wishlist directory only exposes list IDs and names to the verified owner preview; it does not expose stable individual item IDs or verified purchase data. Do not revive the removed reservation system or pretend a local budget plan prevents simultaneous purchases. A future hidden reservation would need stable item identity, an authorized guest flow, a server-enforced unique active reservation, atomic claim/release and isolated simultaneous-request, access-control and redacted-export tests before activation.

The read-only gift budget now accepts 1–99 copies per confirmed unit price (at most 30 price rows). Unknown prices and shipping remain explicit. A download is enabled only after a successful calculation and invalidated by edits or a changed owner snapshot. The standalone, offline-printable HTML contains numbered quantities, prices, totals and any exact group split; no wishlist title, product link, buyer identity, purchase or reservation status. It is not a shared reservation or synchronized document.

The separate meter invoice check uses explicitly entered inclusive dates (up to 732 days), actual billed consumption and unit rate, and the total standing charge for that period. It rounds the consumption cost once to cents, then sums only independently confirmed positive payments identified by short user-chosen labels (max 30). Repeated labels are rejected after whitespace, case and Unicode normalization; different labels for the same payment cannot be identified automatically, and labels are not bank details. Explicitly confirm if no payments have been made. Changing the period or meter clears prior entries; changed source data invalidates the preview. Neither the annual estimate nor the new invoice check writes a transaction to the budget, imports receipts, or proves a bill is correct. The single-rate invoice model does not cover split tariffs, tiered charges, taxes or separate adjustments.

Regression: 100 units × EUR 0.30 + EUR 10 fixed − EUR 35 confirmed payments = EUR 5 due; duplicate proof labels fail closed, distinct payments with identical amounts remain valid. DE/EN browser cases exercise anonymous offline download, duplicate proof rejection, new-period reset, 320px layout and the unchanged cloud fixture. Human print and actual reconciliation tests remain open.

## Itemized vehicle comparison and separate plant-care lists

The existing annual repair/replacement comparison remains available with manual other-cost totals. An optional itemized mode replaces both totals, never adds to them: for each vehicle enter fuel or electricity, taxes and insurance, maintenance/wear/tyres, financing interest and fees, and other running expenses (explicit zero when absent). Both lump-sum fields and historical-copy action are disabled while itemized mode is selected, and the previous manual inputs are retained only for switching back. Exclude the quoted repair, purchase and sale, depreciation and any loan principal already represented by full purchase price. Historical costs remain an editable starting point, not a forecast or automatically categorized recurring estimate. Entered sums cannot detect a user entering the same expense in two categories. The independent monthly comparison now optionally accepts a whole planned monthly distance (0–99,999 km), showing both exact cent amounts at that distance and whether they are equal; 200 + 0.20 × 1,000 = 300 + 0.10 × 1,000 = EUR 400. No expense, rate, vehicle price or book entry is inferred or saved.

The plant sitter preview optionally assigns each selected plant to A or B, or leaves it unassigned. One next planned date per unique plant ID (earliest valid selected due date if duplicates exist); no invented repeating tasks. The combined list shows assignment labels and unassigned tasks; helper-specific files contain only their assigned plants and omit other plants and their data. No helper identity, location, original plant ID, private notes or photos are copied. The user can explicitly substitute a label for the plant name; duplicate labels in a single export require distinct names. Previously checked/moist or watered tasks appear in the handover summary rather than repeating as pending tasks. Pending tasks in offline HTML have mutually exclusive local radio choices: not checked, checked/still moist (not watered), or watered. This is a static copy; choices are not saved or synchronized, and the combined copy should not be used concurrently with separate helper lists. No change to watering history, next date, saved owner data or cloud state. Genuine independent helper/print/real plant checks remain open.

DE/EN isolated regression cases cover replacement of both manual lump sums, the EUR 400 crossover, two helper-specific downloads, unique task assignment, non-watered status, aliases and offline isolation. Real owner-route cases add 320px layout and no writes. No paid release or live mode enabled.

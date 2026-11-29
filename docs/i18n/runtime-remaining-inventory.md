# Remaining DE/EN runtime work — inventory, not release acceptance

Exact main 1ca0a99a83c5a541532603cf641594d272ef4a82, strict run [46271630744](https://github.com/duhrrom11/toolya/actions/runs/46271630744), artifact 15314247868. 102 HTML, 168 JS/MJS, 32 EN, zero missing routes, unexpected noindex or missing sitemap; 34 views without current owner approval, 44 files/551 heuristic occurrences. releaseReady=false. #395 merged 1ca0a99a83c5a541532603cf641594d272ef4a82 after CI 46265642502 (7 success, 13 skipped, all 20 retrieved). #394 merged 324cc643704d142f2aa82d5692aba4c7f8335430, 72/72 extracted-handler Chromium cases passed in both languages; no new tests for those same 36 occurrences absent changed behavior. This evidence is scoped, not full authenticated E2E.

Existing #395 quality job 141354913830: 72/72 general shell, 57/57 authenticated shell, 81 Playwright tests passed, 24 automatically matched occurrences; artifact 15311607593. The strict audit does not load that same-run Playwright report. 24 cannot be subtracted from 515 without exact occurrence joins and overlap checks. Some annotations still reference old source line numbers. Text matches alone are not coverage. The JSON inventory records conservative triage per occurrence; no new PASS claims except #394's documented isolated cases. Existing-specific candidates require exact handler/branch/test-result reconciliation, possible matches require inspection, shared context requires caller-language classification, composite messages require variant review. Count by triage: {"classify-caller-context":51,"possible-existing-test-match-review":64,"review-existing-tests-before-new-test":339,"review-dynamic-variants":48,"covered-isolated-394":36,"existing-specific-test-reconcile":13}.

| File | Candidates | Remaining action |
|---|---:|---|
| `index.html` | 39 | 39 classify-caller-context |
| `tools/baking/index.html` | 7 | 3 possible-existing-test-match-review; 3 review-existing-tests-before-new-test; 1 review-dynamic-variants |
| `tools/budget/index.html` | 36 | 36 covered in #394; reconcile evidence, no duplicate isolated tests |
| `tools/car/index.html` | 24 | 9 possible-existing-test-match-review; 4 existing-specific-test-reconcile; 7 review-existing-tests-before-new-test; 4 review-dynamic-variants |
| `tools/housemates/index.html` | 40 | 33 review-existing-tests-before-new-test; 6 review-dynamic-variants; 1 possible-existing-test-match-review |
| `tools/loans/index.html` | 16 | 8 possible-existing-test-match-review; 6 review-existing-tests-before-new-test; 2 review-dynamic-variants |
| `tools/meters/index.html` | 18 | 4 possible-existing-test-match-review; 11 review-existing-tests-before-new-test; 2 existing-specific-test-reconcile; 1 review-dynamic-variants |
| `tools/moving/index.html` | 14 | 7 possible-existing-test-match-review; 7 review-existing-tests-before-new-test |
| `tools/parking/index.html` | 11 | 2 possible-existing-test-match-review; 8 review-existing-tests-before-new-test; 1 review-dynamic-variants |
| `tools/pet-health/index.html` | 11 | 5 possible-existing-test-match-review; 5 review-existing-tests-before-new-test; 1 review-dynamic-variants |
| `tools/plants/index.html` | 34 | 15 possible-existing-test-match-review; 18 review-existing-tests-before-new-test; 1 review-dynamic-variants |
| `admin-stats-dashboard/wishlist-finder.mjs` | 17 | 11 review-existing-tests-before-new-test; 3 review-dynamic-variants; 1 possible-existing-test-match-review; 2 existing-specific-test-reconcile |
| `assets/estate-owner.js` | 5 | 5 review-existing-tests-before-new-test |
| `assets/helferlein-b3-backform.js` | 1 | 1 classify-caller-context |
| `assets/helferlein-b3-core.js` | 1 | 1 classify-caller-context |
| `assets/helferlein-b3.js` | 1 | 1 classify-caller-context |
| `assets/toolya-consent.js` | 2 | 2 classify-caller-context |
| `dashboard/account-settings.js` | 1 | 1 possible-existing-test-match-review |
| `dashboard/dashboard.js` | 12 | 7 review-dynamic-variants; 5 review-existing-tests-before-new-test |
| `shared/toolya/buddy.mjs` | 1 | 1 classify-caller-context |
| `shared/toolya/cloud-backup.mjs` | 2 | 2 classify-caller-context |
| `shared/toolya/connect-car-budget.mjs` | 1 | 1 classify-caller-context |
| `shared/toolya/connect-expense-budget.mjs` | 1 | 1 classify-caller-context |
| `shared/toolya/connect-panel.mjs` | 2 | 2 classify-caller-context |
| `tools/baking/backstudio-layout.js` | 2 | 2 review-dynamic-variants |
| `tools/baking/backstudio.js` | 1 | 1 review-dynamic-variants |
| `tools/wishes/amazon-bulk-import.mjs` | 1 | 1 review-existing-tests-before-new-test |
| `tools/wishes/amazon-import.mjs` | 5 | 4 review-existing-tests-before-new-test; 1 review-dynamic-variants |
| `tools/wishes/app.mjs` | 60 | 43 review-existing-tests-before-new-test; 12 review-dynamic-variants; 2 possible-existing-test-match-review; 3 existing-specific-test-reconcile |
| `tools/wishes/bookmarks.mjs` | 3 | 3 review-existing-tests-before-new-test |
| `tools/wishes/collection.mjs` | 9 | 9 review-existing-tests-before-new-test |
| `tools/wishes/discover.mjs` | 2 | 2 review-existing-tests-before-new-test |
| `tools/wishes/gift-finder.mjs` | 4 | 4 review-existing-tests-before-new-test |
| `tools/wishes/gift-planner.mjs` | 29 | 28 review-existing-tests-before-new-test; 1 possible-existing-test-match-review |
| `tools/wishes/gift-start.mjs` | 58 | 55 review-existing-tests-before-new-test; 2 review-dynamic-variants; 1 existing-specific-test-reconcile |
| `tools/wishes/gift-task-report.mjs` | 1 | 1 possible-existing-test-match-review |
| `tools/wishes/gift-tasks.mjs` | 19 | 18 review-existing-tests-before-new-test; 1 possible-existing-test-match-review |
| `tools/wishes/lists-dashboard.mjs` | 28 | 3 review-dynamic-variants; 24 review-existing-tests-before-new-test; 1 possible-existing-test-match-review |
| `tools/wishes/my-reservations.mjs` | 6 | 5 review-existing-tests-before-new-test; 1 possible-existing-test-match-review |
| `tools/wishes/occasions.mjs` | 12 | 11 review-existing-tests-before-new-test; 1 possible-existing-test-match-review |
| `tools/wishes/profile.mjs` | 5 | 5 review-existing-tests-before-new-test |
| `tools/wishes/social-dashboard.mjs` | 4 | 4 review-existing-tests-before-new-test |
| `tools/wishes/wish-worlds.mjs` | 1 | 1 existing-specific-test-reconcile |
| `tools/wishes/workspace.mjs` | 4 | 4 review-existing-tests-before-new-test |

## Ordered work packages
1. Reconcile existing successful test annotations against exact current handler, message, fault path and locale; repair stale line references only after matching actual source. Join #394 manifest and CI evidence without double counting. Keep historical artifacts distinct from same-run evidence.
2. Platform/auth and admin: prioritize auth/migration/backup confirmations, destructive actions and error states; check existing browser fixtures first. Shared components: classify actual DE-only vs bilingual callers; test presentation without changing private payloads or diagnostics.
3. Wishes: prioritize app.mjs, gift-start, gift-planner, lists-dashboard, gift-tasks, public/private visibility and backup restore; reuse existing admin, gift backup, wish-worlds and profile/search fixtures where exact. Test remaining distinct dynamic variants and mutations with synthetic fixtures.
4. Car/meters, organization, plants/baking/pet health: reuse handler validation tests and existing isolated shell tests; extend only missing scenarios, including cancellation, session changes and negative paths. Shell evidence does not establish all dialogs.
5. Re-run combined evidence on current main, preserve actual results and obtain explicit owner approval only after scoped review. Original 28 requirements, full authenticated live workflows, physical microphone/default OCR CDN and production schema remain separate unverified requirements. No production writes, gate relaxation, or approval change. #390 never merge. NO-GO.

# Budget release acceptance — reconstructed evidence matrix

PR #360; evidence baseline `5105dd8717d37ea393743eebafdea035e04b4f44`.

This is a reconstructed checklist, NOT the original 28 requirements. Original wording unavailable after prior-context and PR/issue search. No owner acceptance asserted. Domain tests prove isolated behavior, not full production or UI coverage. No translation work, gate modifications, migration, merge or deployment authorized by this document.

| # | Functional check | Evidence scope |
|---|---|---|
| 1 | Centgenaue Beträge und Summen | Domain |
| 2 | Datumsvalidierung | Domain |
| 3 | CSV-Parser inkl. BOM und Quotes | Domain |
| 4 | Bankdatei-Encoding | Domain |
| 5 | Bankimport-Vorschau und Spaltenmapping | Domain |
| 6 | Bank-ID und Quellenscope | Domain |
| 7 | Wiederholungsimport ohne Bank-ID | Domain |
| 8 | Geschütztes Import-Undo | Domain |
| 9 | Bankprofile speichern/umbenennen/löschen | Domain |
| 10 | Kategorienregeln und manuelle Overrides | Domain |
| 11 | Sammelbearbeitung und Prüfstatus | Domain |
| 12 | Buchungsaufteilungen | Domain |
| 13 | Mehrfache Erstattungen | Domain |
| 14 | Umbuchungen aus Geldfluss ausschließen | Domain |
| 15 | Historische Korrekturen und CSV-Geldfluss | Domain + Browser |
| 16 | Wiederkehrende Zahlungen und Preisänderungen | Domain |
| 17 | Zahltag, Übertrag und Rücklagen | Domain |
| 18 | Prognose und Zahlungszuordnung | Domain |
| 19 | Vertrags-/Zahlungsstatus | Domain |
| 20 | Zählerkosten und Tarifbezug | Domain |
| 21 | Autokostenimport mit Bestätigung | Domain |
| 22 | Belegerfassung, OCR und Spracheingabe | Domain (Hilfsfunktionen, keine reale OCR-Abnahme) |
| 23 | Belegstapel und Sitzungswechsel | Domain |
| 24 | Belegübernahme und ZIP-Export | Domain |
| 25 | Backup-Roundtrip und Sitzungswechsel | Domain + Browser |
| 26 | Konkurrierende Revisionen | Domain |
| 27 | Verlorene Schreibbestätigung und Reload | Domain |
| 28 | Haushaltsfreigaben und RLS | Isolierte RLS + Browser |

## Evidence
- [Domain: 37 passed, 0 failed](https://github.com/duhrrom11/toolya/actions/runs/46206732872)
- [Isolated browser: passed](https://github.com/duhrrom11/toolya/actions/runs/46206732663)
- [Isolated RLS: passed](https://github.com/duhrrom11/toolya/actions/runs/46206733159)
- [Connect: passed](https://github.com/duhrrom11/toolya/actions/runs/46206732662)

## Decision: NO-GO
Original requirements unavailable; full end-to-end/owner acceptance not established; strict candidate failed and strict release gate skipped. Platform and DE-EN workflows still running at evidence capture. Feature freeze and all gates unchanged. Production untouched.

## OCR and speech follow-up
Baseline `9687b54993f1187809d8ee0417683ee50c57610b`: [isolated browser passed](https://github.com/duhrrom11/toolya/actions/runs/46207435722), [domain passed](https://github.com/duhrrom11/toolya/actions/runs/46207435682). Delayed callbacks now check session and connected view. Commit `c7a3afd69658905a9bd2b2621d071d2ecf00360a` adds controlled speech/OCR callbacks for view and session changes, worker cleanup and zero writes; new CI evidence pending. Real microphone hardware and actual OCR engine accuracy remain unverified. Item 22 remains partial; NO-GO unchanged.

## OCR evidence update
Delayed speech/OCR browser regression passed on [c7a3afd](https://github.com/duhrrom11/toolya/actions/runs/46207693316) and [a2585ef](https://github.com/duhrrom11/toolya/actions/runs/46207702048). Native Tesseract 5.5.0 executed in an isolated local container against three generated receipt images (deu, eng, deu+eng): all 14 expected lines recognized, including exact totals. Reproducible optional smoke: `python tests/budget/ocr-native-smoke.py` (commit edc3b6f). Native OCR does not establish browser WASM/CDN integration or physical microphone acceptance. Item 22 remains partial. No release gate changes; NO-GO.

## Real browser OCR CI
Added actual Chromium/WebAssembly recognition of three synthetic canvas receipts, using production loader with locally served Tesseract.js 5.1.1 and core 5.1.1, Ubuntu language data and no application network requests. Separate workflow `budget-ocr-browser.yml`; first execution pending. The worker paths are test overrides, so production CDN availability is not established. Item 22 remains partial until successful CI and microphone limitations remain. Clever sparen run 46208061247 failed during OS dependency installation, before application checks. No strict gate or deployment changes.

## Confirmed browser OCR acceptance
Baseline `df2eaf319203037b3e994b009d2a7f06c87195f2`: 16/18 workflows passed, strict candidate failed and strict gate skipped. [Real browser OCR](https://github.com/duhrrom11/toolya/actions/runs/46208254912) logs confirm PASS deu 3, PASS eng 3, PASS deu+eng 3 (9/9 expected lines, 3/3 totals). [Clever sparen](https://github.com/duhrrom11/toolya/actions/runs/46208254925) passed on retry baseline; both Clever jobs now pinned to Ubuntu 24.04 to avoid previously observed dependency installation failure on 26.04. New CI pending. Item 22: real isolated browser engine and simulated speech callbacks verified; physical microphone and production CDN/default worker paths remain unverified. Original requirements and complete end-to-end/owner acceptance remain unavailable. NO-GO; strict gate unchanged.

## Security audit follow-up
Baseline 6247918: Clever sparen, actual browser OCR, budget domain/browser and isolated household RLS passed. Repository instance now binds first verified user (dd1cd53); regression rejects stale account A revision on B before RPC (f1f5bff). Snapshot validator rejects malformed entries/goals (70f3687, 8270879 tests). New CI pending. Remaining critical gap: account change between getUser verification and RPC token selection; requires request-scoped verified token or server-side expected-owner enforcement and isolated tests. Backup FileReader start-to-load session binding still requires verification. Production OCR loader uses CDN major-version URL; actual default worker/CDN paths not covered by isolated WASM tests. No production changes. NO-GO unchanged.

## 29 November 2026 — staged security and functional revalidation
Current verified main baseline: `2ed5fde305a6324dfce71773ccad61f5deb5e627`. This is a reconstructed matrix, not the original specification. Prior successful CI runs apply to their exact commits only. No live or owner acceptance inferred.

| Items | Additional verified evidence on merged PRs | Remaining scope |
|---|---|---|
| 1–4 | Existing isolated domain baseline | End-to-end DE/EN coverage |
| 5–9 | [#381](https://github.com/duhrrom11/toolya/pull/381): replay, undo, session guards, profile lifecycle | Full locale roundtrip and real bank formats |
| 10–11 | [#382](https://github.com/duhrrom11/toolya/pull/382): rule validation, isolated bulk selection and session tests | Full rule editor DE/EN lifecycle |
| 12–14 | [#383](https://github.com/duhrrom11/toolya/pull/383): split/refund/transfer domain and browser tests | Full locale and concurrency acceptance |
| 15 | Existing domain and isolated CSV browser evidence | Complete export/locale matrix |
| 16–19 | [#384](https://github.com/duhrrom11/toolya/pull/384): forecast invalidation and planning browser tests | Full planning UI/locale acceptance |
| 20–21 | [#385](https://github.com/duhrrom11/toolya/pull/385): meter/tariff and car review guards, isolated browser/domain | Live source integration not exercised |
| 22–24 | Existing real isolated OCR, speech callback and ZIP tests; [#388](https://github.com/duhrrom11/toolya/pull/388) passed before synchronization | Final synchronized CI pending; physical microphone and production CDN unverified |
| 25–27 | [#379](https://github.com/duhrrom11/toolya/pull/379): request identity and backup session protection, isolated CI | Full recovery and live acceptance |
| 28 | [#386](https://github.com/duhrrom11/toolya/pull/386) passed isolated RLS before synchronization | Final synchronized CI pending; production schema/deployment unverified |

Bank import locale roundtrip: this change adds in-place translation of owned static/dynamic labels and preserves local file, mappings, row selection and category overrides; new isolated Chromium regression pending. All 28 items have some historical test evidence, but none is asserted as fully owner/live accepted solely from this matrix. Strict candidate/gate status and original requirements still prevent release. NO-GO unchanged; no production data, migration or branch deletion.

## Current gate and deployment verification
Main `9ec2f049bc4db10147923008b7b22d04ffe932d8` includes #386 (18 successful jobs, 12 skipped; isolated RLS passed). [Pages deployment](https://github.com/duhrrom11/toolya/actions/runs/46251587742) and [read-only production health](https://github.com/duhrrom11/toolya/actions/runs/46251587779) succeeded on that exact SHA. This does not verify production household schema or authenticated writes. #388 and #389 passed their previous CI (20/18 successful respectively), synchronized heads 3ddf50623ee94b08cb7b6c473c6f5514d6d7eda0 and d021792d8de74d72d0903dc1ad74bd5118a10abe require new CI. Item 28 isolated RLS evidence confirmed; items 22–24 await final merge. Current toolya-ci-gate.yml checks all selected jobs; i18n-ci.yml strict mode is opt-in or release-branch specific. A historical strict success (45706203438, 067122b) is not current-main evidence. No current strict success established; no gate or approval modification. Full DE/EN runtime/owner acceptance, physical microphone, default OCR CDN and original requirements remain open. NO-GO.

## Strict audit execution — 29 November 2026
[Audit #390 run 46255746606](https://github.com/duhrrom11/toolya/actions/runs/46255746606) evaluated exact baseline 2db94449731c693c63b1666ccfd31e0ac44024a5, failed strict gate. Report artifact 15308082245: 94 HTML, 168 JS/MJS, 28 EN pages, 12 routes without recognized EN coverage, 34 partial app views, owner approval not current, 1 EN noindex, missing sitemap en/unplugged/complete-story/index.html, 44 dynamic candidate files. All five entrypoints assign document language; zero suspicious sampled German HTML candidates. Budget index 36 runtime candidates, not proven defects. #388 now merged 6c989ea8bcd48528d3f26a605f5f66ac9c91fe9a after synchronized CI 20 success/10 skipped. Items 22–24 isolated CI confirmed; physical microphone/default CDN/live acceptance remain open. #389 previous CI 18 success/12 skipped; new combined CI required. Strict NO-GO; audit-only PR not merged, approval unchanged.

## Bank locale final merge and magazine audit triage
#389 final CI [46256711841](https://github.com/duhrrom11/toolya/actions/runs/46256711841) 18 successful/12 skipped, merged d851e95ac15907fb8c9c3597477b1b2a20292130. Bank locale roundtrip isolated test confirmed. #390 strict audit 12 missing recognized routes correspond to the magazine manifest (12 pairs); complete-story noindex and absence from sitemap are intentional duplicate-reading policy, not a missing translation. Correct recognition requires real reciprocal hreflang, language and canonical checks, with narrowly scoped reading exception. Performance replay must accept an already fully patched base while rejecting partial/duplicate state; historical byte comparison and visual thresholds unchanged. New CI and strict rerun required. Snapshot approval remains stale, NO-GO. No production writes or changes to approval.

## Current consolidated functional evidence
Final #389 run 46256711841 confirms budget-browser (141327017532), budget-domain (141327017554), OCR (141327017545), household RLS (141327017650), Clever domain/browser, i18n tests/quality/parking/node regressions and Toolya CI Gate all successful; strict-international skipped. This is exact PR-head evidence for all nine merged functional patches, not a new complete live acceptance. Items 1–28 have scoped historical automated evidence; full authenticated DE/EN flows, real microphone, default CDN paths, production household schema and original requirements remain unverified. #392 prior CI omitted performance due to path selection; script and patch inputs added to performance filter (379f0d4a37b830024c9a3d2811d463a00569def5); full selected CI required. Audit-only #390 rerun pinned to current main d851e95ac15907fb8c9c3597477b1b2a20292130, run 46257613102 pending at evidence capture. Repeat after #392 merge; no fabricated approval. NO-GO.

## Confirmed audit correction merge and repeat evidence
#392 merged 44f0883fa37c0344cb6bc3f838ae36a691a2c285 after [CI 46257692327](https://github.com/duhrrom11/toolya/actions/runs/46257692327): 30 successful, zero skipped/failed. Performance home candidate 141330135708 verified promoted bytes, historical minimum PSNR 38.61 (threshold 30), all eight current comparisons pixel-identical (sentinel 99). Second strict audit [46257613102](https://github.com/duhrrom11/toolya/actions/runs/46257613102) on d851e95 failed with unchanged 12 missing routes, 34 views without current approval, 1 noindex, 1 missing sitemap, 44 candidate source files; artifact 15308645980. Third strict audit pinned to merged 44f0883, audit-only #390 head fa4fcc03ee47803f8e0c39382df1909a3071e73b, result pending. No claim of cleared blockers until actual results. All nine functional PRs merged; complete live/owner acceptance remains unverified. NO-GO; no production writes, approval changes or branch deletion.

## Confirmed third strict audit — corrected main
[Run 46261774778](https://github.com/duhrrom11/toolya/actions/runs/46261774778), artifact [15309814441](https://github.com/duhrrom11/toolya/actions/runs/46261774778/artifacts/15309814441), exact main 44f0883fa37c0344cb6bc3f838ae36a691a2c285: 94 HTML, 168 JS/MJS, 28 EN pages. Missing recognized routes 12→0, unexpected EN noindex 1→0, missing EN sitemap 1→0. Intentional duplicate reading exclusion verified (en/unplugged/complete-story/index.html), zero sitemap conflicts. All five entrypoints assign lang, zero sampled German EN HTML candidates. 34 application views without current owner approval, 44 runtime candidate files, 36 budget-index candidates remain. Strict releaseReady=false; current snapshot approval is the remaining reported technical blocker, not proof of complete runtime coverage. Prior pending statements superseded by this evidence. No approval modification. #390 remains unmerged; no production writes or branch deletion. Full 28-point owner/live acceptance remains NO-GO.

## Current merged runtime evidence
#394 merged 324cc643704d142f2aa82d5692aba4c7f8335430 (33 successful, 2 skipped, 35 total), 36/36 DE and 36/36 EN isolated candidate scenarios passed. #395 merged 1ca0a99a83c5a541532603cf641594d272ef4a82 (7 successful, 13 skipped, 20 total). Strict current-main audit 46271630744: 102 HTML, 32 EN, zero missing routes/noindex/sitemap defects, 34 views without current approval, 44 candidate files/551 occurrences; releaseReady=false. See docs/i18n/runtime-remaining-inventory.md and .json for conservative deduplicated planning; 36 budget occurrences excluded from new isolated test work. Full live/owner acceptance remains NO-GO; no approval changes.

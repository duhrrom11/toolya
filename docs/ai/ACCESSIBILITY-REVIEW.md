# Toolya: Accessibility review scope (2026-12-06)

This is a repeatable evidence inventory, not a WCAG 2.2 AA certificate.

- Static inventory: `node --test tests/i18n/sitewide-inventory.test.mjs` enumerates every tracked HTML file except test fixtures. It reports page metadata, static name/label candidates, missing alt and duplicated IDs. Results live in test-results/i18n-quality/sitewide-accessibility-inventory.json; never copy private runtime values into reports.
- Public editorial browser inventory: `npx playwright test tests/browser/tool-pages-sitewide-audit.spec.cjs`. Real static markup at 320/390/768/1440px, light/dark media and reduced motion; local GET only, external resources blocked. Findings are candidates, not pass/fail criteria for contrast, target spacing exceptions or computed accessible names.
- Layout-order regression: `npx playwright test tests/browser/tool-pages-task-order.spec.cjs`. Synthetic browser layout fixture, existing core and CSS, saved/default order and cancel behavior; no production writes.
- Existing isolated application/estate/dashboard/browser suites remain authoritative for authenticated state, business actions and security.

Manual acceptance still requires keyboard traversal with visible focus (including dialogs and sticky navigation), actual screen-reader use, contrast against composited backgrounds, 200% zoom/reflow, error recovery and real application states with mock data. Test keyboard and screen-reader reading order against visual order. Review every candidate in context; do not treat absent static labels as proof of inaccessible runtime UI. External styles blocked in the editorial run can affect results. No claim of full conformance from these checks alone.

## Deeper automated evidence
- Editorial audit expanded to both requested media schemes at each of four widths (560 views for 70 pages), plus 70 root-font scaling probes at 640px. Root scaling is not browser zoom and does not replace manual 200% text resizing/400% reflow testing.
- `accessibility-evidence.cjs` records precise selectors, input type, associated label dimensions, clipped/inline exceptions, computed Chromium AX roles/names, and conservative flat-background contrast candidates. Translucent/gradient/image/unknown backgrounds are not scored; disabled controls and spacing exceptions require review. AX names are not actual assistive-technology output.
- `tool-pages-accessibility-depth.spec.cjs` samples the twelve tool shells and dashboard under guest and synthetic authenticated fixtures, four width/scheme combinations each, and checks locale focus retention. No external traffic or production records; some protected states remain locked by design. Actual manual screenreader acceptance remains open.

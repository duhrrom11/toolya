# Microsoft Excel — Toolya Backstudio

Reuse the formula-based workbook created for Google Sheets. Native XLSX, no VBA, add-in, external connections, model calls, API credentials or new infrastructure. Excel itself may require an existing license; compatible spreadsheet applications can open XLSX.

## Formula contract
See [Google Sheets](google-sheets.md) for cell layout and validation. OOXML formulas use English function names and comma separators regardless of display locale. The formula contract is identical; optional batter depths must both be provided or both omitted. Display amounts rounded to two decimals, not an exact serialization of MCP responses.

## Verification 2026-12-10
Existing local XLSX reused without modification. ZIP integrity passed; no macro or external-link entries in package. Saved cells B10/C10, B12, B13 and D16:D18 inspected: 530.929158456675, 314.1592653589793, factor 0.591715976331361, valid equal-depth status, 177.51/118.34/88.76. Existing local workbook tests and native Sheets sample documented in google-sheets.md. Preview inspected. Actual Microsoft Excel desktop/web execution not verified. Local downloadable workbook delivered to operator; binary not yet stored on public repository or website.

## Distribution
Before website release, store the verified binary in an appropriate existing public download path, compare its checksum, check existing Pages artifact and link behavior, and obtain required CI release evidence. No marketplace submission or new Office add-in needed for the initial template.

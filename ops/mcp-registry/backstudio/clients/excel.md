# Microsoft Excel — Toolya Backstudio

Reuse the formula-based workbook created for Google Sheets. Native XLSX, no VBA, add-in, external connections, model calls, API credentials or new infrastructure. Excel itself may require an existing license; compatible spreadsheet applications can open XLSX.

## Formula contract
See [Google Sheets](google-sheets.md) for cell layout and validation. OOXML formulas use English function names and comma separators regardless of display locale. The formula contract is identical; optional batter depths must both be provided or both omitted. Display amounts rounded to two decimals, not an exact serialization of MCP responses.

## Verification 2026-12-10
Existing local XLSX reused without modification. ZIP integrity passed; no macro or external-link entries in package. Saved cells B10/C10, B12, B13 and D16:D18 inspected: 530.929158456675, 314.1592653589793, factor 0.591715976331361, valid equal-depth status, 177.51/118.34/88.76. Existing local workbook tests and native Sheets sample documented in google-sheets.md. Preview inspected. Actual Microsoft Excel desktop/web execution not verified. Local downloadable workbook delivered to operator; binary not yet stored on public repository or website.

## Version 1.1 — compatibility improvement

[Download the German-language XLSX 1.1](https://toolya.app/everywhere/downloads/Toolya-Backstudio-1.1.xlsx). Open in an existing Excel or compatible spreadsheet application, edit only yellow inputs, and preserve the formulas. The formula in all 50 ingredient rows uses ISBLANK rather than equality to an empty string. This avoids treating a numeric zero as an empty cell in the local calculation engine. No macro, add-in, external connection or API call. Native Excel desktop/web execution remains unverified; an existing license or account may be needed for your chosen application.

Version 1.0 produced an empty result for a numeric zero in the local formula engine while native Google Sheets returned zero. Version 1.1 passed all 14 cases using the local calculation engine and a separate native Sheets copy with equivalent formulas; see [test matrix](google-sheets.md#version-11-compatibility-verification). The updated XLSX preview was inspected; ZIP integrity, formula cells, shape validation and saved example values were checked. Version 1.1 is 6150 bytes, SHA-256 d3aa027ca3a433c228592a5d8bfc68bcf90445e5e91dce81b3dadcdc57010c69. Actual native Excel and native XLSX-to-Sheets import remain open.

## Distribution

The existing [version 1.0](https://toolya.app/everywhere/downloads/Toolya-Backstudio.xlsx) remains byte-identical and available as an archive. Both versions are covered by [SHA-256 checksums](https://toolya.app/everywhere/downloads/SHA256SUMS.txt). The public download links and production byte checks are part of the Toolya Everywhere CI. No marketplace submission or new Office add-in is required.

# Google Sheets — Backstudio

No Apps Script, add-on, external API calls, credentials or new infrastructure. Formula-based template for straight-sided round/rectangular pans, dimensions in cm (1–100), both optional batter depths or neither, up to 50 ingredients (0–1,000,000 each). Same geometry as the published MCP calculator; display amounts rounded to two decimals. Not an API client; no automatic sync with the website. No baking time or fill-capacity estimate.

## Public download and setup

[Create your own Google Sheets copy](https://docs.google.com/spreadsheets/d/1O5YNyrD-kbenMjEB8weeAMuHllE85AwMcBtVwYH_Cvs/copy). Sign in to your existing Google account and confirm Make a copy. The German-language original is shared read-only; edit the yellow sample inputs only in your personal copy. The operator confirmed successful copying with a separate Google account on 2026-12-11. No Toolya account or paid add-on is required for this formula template. Keep your recipes private and follow Google's own account and storage limits.

Alternatively, download [Backstudio 1.1 XLSX](https://toolya.app/everywhere/downloads/Toolya-Backstudio-1.1.xlsx). The workbook is in German. In Google Sheets, create or open a spreadsheet, choose File → Import → Upload, select the downloaded XLSX and import as a new spreadsheet. Overwrite the yellow sample inputs. The native formula implementation has passed the tests below; the XLSX-to-Sheets import itself could not be completed with the connected import action and remains unverified. If import fails, reproduce the formulas below. Keep your recipes private and avoid granting edit access to a shared template.

## Reproduce

On a sheet named Backstudio, set B5:C5 to Rund/Rechteckig, B6:C6 diameter, B7:C7 length, B8:C8 width, B9:C9 optional depth. Use B10 and C10 for areas. Formula for B10 (English function names, German locale):
```
=IFERROR(IF(B5="Rund";IF(AND(ISNUMBER(B6);B6>=1;B6<=100);PI()*B6^2/4;"");IF(B5="Rechteckig";IF(AND(ISNUMBER(B7);ISNUMBER(B8);B7>=1;B7<=100;B8>=1;B8<=100);B7*B8;"");""));"")
```
Copy to C10. B12:
```
=IFERROR(IF(AND(ISNUMBER(B10);ISNUMBER(C10);B10>0;C10>0);IF(AND(ISBLANK(B9);ISBLANK(C9));C10/B10;IF(AND(ISNUMBER(B9);ISNUMBER(C9);B9>=1;B9<=100;C9>=1;C9<=100);C10*C9/(B10*B9);""));"");"")
```
B13:
```
=IF(ISNUMBER(B12);IF(AND(ISBLANK(B9);ISBLANK(C9));"OK – gleiche Teighöhe";"OK – unterschiedliche Teighöhen");"Maße / beide Teighöhen prüfen")
```
Ingredients in A16:C65 (name, amount, unit). D16, fill down to D65:
```
=IFERROR(IF(ISBLANK(B16);"";IF(AND(ISNUMBER($B$12);ISNUMBER(B16);B16>=0;B16<=1000000);ROUND(B16*$B$12;2);"Prüfen"));"Prüfen")
```
Use commas instead of semicolons in comma-separator locales.

## Verification 2026-12-10

Local workbook formula engine: six scenarios passed (round, mixed geometry, depths, missing depth, zero diameter, negative ingredient). Native Google Sheets created and read back with German locale; comma separators initially gave parse errors, corrected all 54 formulas to semicolons. Native sample verified factor 0.591715976331361 and amounts 177.51, 118.34, 88.76. No public sharing or Marketplace submission verified. Private native file URL intentionally not recorded in public repository. No production data changes. Website: https://toolya.app/tools/baking/.

## Version 1.1 compatibility verification

A separate private native copy was used for all 14 cases below. All passed with the updated ISBLANK formula in D16:D65. The sample inputs were restored, and the original private sheet was not modified. The updated formula distinguishes a literal blank from a numeric zero; a nonnumeric entry yields “Prüfen”. At the time of these tests, no public sharing had been performed. The separate release copy described above was subsequently shared by the operator; the private original remains private.

| Scenario | Expected output | Native Sheets | Local XLSX formula engine |
|---|---:|---|---|
| Round 26 → 20 cm, 300 g | 177.51 | Pass | Pass |
| Round 20 → 20×30 cm, 100 g | 190.99 | Pass | Pass |
| Rectangle 20×30 → round 20 cm, 300 g | 157.08 | Pass | Pass |
| Rectangular pans 20×20×4 → 10×20×6, 100 g | 75 | Pass | Pass |
| Only one depth | Prüfen | Pass | Pass |
| Zero diameter | Prüfen | Pass | Pass |
| Diameter 101 cm | Prüfen | Pass | Pass |
| Negative ingredient | Prüfen | Pass | Pass |
| Zero ingredient | 0 | Pass | Pass |
| Blank ingredient | blank | Pass | Pass |
| Last ingredient row, 1,000,000 | 591715.98 | Pass | Pass |
| Ingredient over 1,000,000 | Prüfen | Pass | Pass |
| Rectangular boundary dimensions 1×1 → 100×100 | 10000 | Pass | Pass |
| Nonnumeric ingredient | Prüfen | Pass | Pass |

Tests use only synthetic inputs. They do not establish native Microsoft Excel execution or XLSX import into Google Sheets. No new service, paid license, add-on or API is required by the formulas.

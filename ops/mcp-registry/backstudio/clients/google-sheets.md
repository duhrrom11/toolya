# Google Sheets — Backstudio

No Apps Script, add-on, external API calls, credentials or new infrastructure. Formula-based template for straight-sided round/rectangular pans, dimensions in cm (1–100), both optional batter depths or neither, up to 50 ingredients (0–1,000,000 each). Same geometry as the published MCP calculator; display amounts rounded to two decimals. Not an API client; no automatic sync with the website. No baking time or fill-capacity estimate.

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
=IFERROR(IF(B16="";"";IF(AND(ISNUMBER($B$12);ISNUMBER(B16);B16>=0;B16<=1000000);ROUND(B16*$B$12;2);"Prüfen"));"Prüfen")
```
Use commas instead of semicolons in comma-separator locales.

## Verification 2026-12-10

Local workbook formula engine: six scenarios passed (round, mixed geometry, depths, missing depth, zero diameter, negative ingredient). Native Google Sheets created and read back with German locale; comma separators initially gave parse errors, corrected all 54 formulas to semicolons. Native sample verified factor 0.591715976331361 and amounts 177.51, 118.34, 88.76. No public sharing or Marketplace submission verified. Private native file URL intentionally not recorded in public repository. No production data changes. Website: https://toolya.app/tools/baking/.

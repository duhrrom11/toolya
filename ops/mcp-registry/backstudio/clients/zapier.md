# Zapier — Toolya Backstudio

Use the native MCP Client (beta), not Zapier's outbound MCP server, premium API by Zapier or an AI by Zapier step. No new Toolya server, API key, account or paid model required. Zapier Free currently includes 100 monthly tasks and one trigger plus one action; actual MCP Client availability on a Free account remains unverified.

## Setup

In Zapier Apps, Add connection > MCP Client. Server URL: https://toolya-ai-backstudio.toolya.workers.dev/mcp; transport Streamable HTTP; OAuth No; leave optional bearer token blank. If the connection fails, stop and inspect errors; never invent credentials. Select Run Read-Only Tool (or Run Tool if the read-only event does not expose the calculator), choose scale_baking_recipe and map the arguments from zapier-backstudio-example.json. Enable error handling and content parsing. This JSON is a reference fixture, NOT a Zap import/export format.

Start with an inactive draft and a synthetic test. Expect factor 400/676 and amounts rounded for comparison to 177.51, 118.34, 88.76. Verify structuredContent and fail on isError, missing/invalid data or transport errors. No downstream writes, schedules or automatic retries in the example. A further destination action may require a paid multi-step plan. No AI step needed. Delete draft and connection to undo; do not remove unrelated connections.

## Verification and release

Fixture shares the Make reference arguments and expected geometry. Offline structural/numeric checks only; actual Zapier connection, mapping, entitlement, response and catalog publishing remain unverified. No authenticated Zapier workspace or matching connector available in this task. No Zap created, activated or published. No credits consumed. No source-code license grant or custom app listing.

Sources checked 2026-12-10:
- https://help.zapier.com/hc/en-us/articles/38777069364109-Connect-remote-MCP-servers-to-Zapier-using-MCP-Client
- https://help.zapier.com/hc/en-us/articles/32337438839565-What-s-included-in-Zapier-s-Free-plan
- https://help.zapier.com/hc/en-us/articles/44391660158733-How-to-get-started-with-API-by-Zapier

## Offline code step

[Download the JavaScript text](https://toolya.app/everywhere/automation/Toolya-Zapier-Code-1.0.txt) and [example recipe JSON](https://toolya.app/everywhere/automation/Toolya-Recipe-Example-1.0.json). In an existing Classic Zap draft with a suitable trigger, add Code by Zapier → Run Javascript. Under Input Data add key recipe_json and map a JSON string (for a manual test paste the example JSON text). Paste the entire downloaded JavaScript into the editor; test the action and inspect factor and amounts_json. The sample yields 400/676 and approximately [177.51,118.34,88.76]. The output amounts_json is JSON text. Invalid inputs throw an error. No external API or SDK, no schedule or additional destination. See [offline contract](automation.md#n8n). Do not activate the Zap or send data elsewhere until reviewing the trigger, quotas and privacy. The actual code is locally tested; the native Zapier editor/action remains unverified. Official Code help lists Free runtime, but your account and task limits still apply. This is a paste-ready step, not a full importable Zap. Full Classic Zap JSON import/export is restricted to Team/Enterprise. No task usage or paid subscription by Toolya's tests.

References: https://help.zapier.com/hc/en-us/articles/45405528551181-Using-Code-by-Zapier ; https://help.zapier.com/hc/en-us/articles/8496310939021-Use-JavaScript-code-in-Classic-Zaps ; https://help.zapier.com/hc/en-us/articles/8496308481933-Import-and-export-Zaps-in-your-Team-or-Enterprise-account

## Paste-ready input and task guard

In the existing Classic Zap draft, keep the trigger and exactly one calculation action. For the Code by Zapier JavaScript action use this one Input Data key: `recipe_json`. Its value for the synthetic manual test is this **JSON text**, not a nested object or a quoted JSON string:

```json
{"source":{"shape":"round","diameter":26},"target":{"shape":"round","diameter":20},"amounts":[300,200,150]}
```

Paste the downloaded JavaScript unchanged. Expected output fields: `factor` is approximately 0.591715976331361; `amounts_json` is a string containing a JSON array with three unrounded numbers, approximately [177.5147928994, 118.3431952663, 88.7573964497]. Compare numerically after parsing; round only for display. If the result is missing, malformed or an error, stop. Do not add a destination action to the Free two-step Zap.

**Budget and privacy:** the calculation runs in Zapier's hosted Code step; no external API call does not mean that recipe data stays on your device. Zapier may retain inputs and outputs in its test/run history. Use only synthetic inputs for this check. Zapier documents 100 monthly tasks shared across the applicable Free plan uses, one trigger plus one action, a 1-second Code runtime and a rate limit of 10 Code requests per 60 seconds. A successful standard Code action uses one task; budget one task per sample run, without additional actions or SDK calls. The theoretical maximum of 100 runs assumes no other usage. Check account entitlement and available tasks first, including any trial expiry; do not activate pay-per-task billing, upgrade or use extended runtimes. If the step is unavailable, times out or requires a paid feature, leave the draft inactive and use the existing Toolya Google Sheets copy or local XLSX instead. No native run or actual billing measurement has been performed by Toolya.

Sources checked 2026-12-11: https://help.zapier.com/hc/en-us/articles/32337438839565-What-s-included-in-Zapier-s-Free-plan ; https://help.zapier.com/hc/en-us/articles/45405528551181-Using-Code-by-Zapier ; https://help.zapier.com/hc/en-us/articles/45885581698573-How-is-Code-by-Zapier-usage-measured ; https://help.zapier.com/hc/en-us/articles/29971850476173-Code-by-Zapier-rate-limits

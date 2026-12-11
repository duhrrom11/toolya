# Toolya Everywhere — automation templates 1.0

All templates start manually or as an unactivated draft. No Toolya accounts, automatic writes, schedules, model calls, new paid subscriptions or external destinations. Existing host software, task/credit quotas and administrator policy still apply. The files are ordinary public downloads; not marketplace listings. Use synthetic inputs for tests. The offline calculators do not contact Toolya or synchronize its website data. In this guide, offline means no external calculator API call: Make and Zapier still execute on their own hosted infrastructure and may retain inputs and outputs in execution history. Use synthetic inputs for manual checks.

## n8n

- [Manual MCP workflow](https://toolya.app/everywhere/automation/Toolya-n8n-MCP-1.0.json): unchanged original; native n8n 2.50.8 execution previously verified in run 48552464448. It calls the public Toolya MCP server; review its privacy/terms. No model.
- [Offline batch workflow](https://toolya.app/everywhere/automation/Toolya-n8n-Offline-1.0.json): import from file into an existing n8n instance. Leave inactive. Open the Code node, edit the sample `recipes` array, execute manually. The two samples produce factors 400/676 and 0.75; second amounts [75,0,37.5]. Up to 50 recipes per run, 1–50 amounts per recipe. A failed input stops the calculation, with no downstream writes. The native import/execution gate uses disposable n8n 2.50.8 with networking disabled; actual evidence is the linked release CI, not a claim about all n8n versions. Host execution history may still retain data.
- The offline input format uses `source`, `target`, `amounts`. Shape `round` uses `diameter`; shape `rectangle` uses `length` and `width`. Optional `depth` on both pans or neither. Dimensions numeric 1–100 cm, amounts numeric 0–1,000,000. It assumes straight-sided pans, same batter, and returns unrounded numeric outputs. Round for display only. Not a baking-time or capacity calculator. The offline input format is not a promise of identical hosted MCP input schema.

## Make

See [Make](make.md#clipboard-example). Two simple Tools / Set variable modules for the round-pan sample, with a manual setup fallback. The clipboard file is a candidate based on a published Make Community module-export shape, not an actual tested export. It contains no account connections. Native import and execution remain unverified. The manual fallback gives the exact two mapping values and an estimated two credits per run; check your remaining quota.

## Zapier

See [Zapier](zapier.md#offline-code-step). A JavaScript step and separate JSON input file. Code calculates within the hosted step, with no SDK/network call; native Zapier execution remains unverified. Official Code documentation lists Free runtime limits; tasks still count toward plan usage. Full Classic Zap JSON import is restricted to Team/Enterprise in the official help. No paid import workflow promised. The manual input and task guard in the linked guide explain the existing one-action setup and standard runtime; do not enable paid overages.

## Verification

Run `node --test tests/everywhere/automation.test.cjs`. The shipped n8n and Zapier code is evaluated against six valid and ten invalid recipe cases; the n8n batch script and malformed input are tested, and the Make module structure and independent sample arithmetic are checked. The test does not execute Make or Zapier. The n8n CI additionally imports and executes the offline workflow without network access. The hub tests exercise the five new download links in both languages and retain all previous package checks. The production gate checks exact served bytes after merge.

Sources checked 2026-12-11:
- https://docs.n8n.io/workflows/export-import/
- https://help.make.com/blueprints
- https://help.make.com/scenario-variables
- https://community.make.com/t/how-to-add-values-to-an-array-within-a-repeater/72254 (clipboard schema example, not native verification)
- https://help.zapier.com/hc/en-us/articles/8496310939021-Use-JavaScript-code-in-Classic-Zaps
- https://help.zapier.com/hc/en-us/articles/45405528551181-Using-Code-by-Zapier
- https://help.zapier.com/hc/en-us/articles/8496308481933-Import-and-export-Zaps-in-your-Team-or-Enterprise-account

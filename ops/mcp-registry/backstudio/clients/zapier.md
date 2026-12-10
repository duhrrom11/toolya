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

# Make — Toolya Backstudio

Use Make's native MCP Client to call the existing public Toolya calculator. No custom app, new server, Toolya API key, paid AI model, or marketplace registration required for this setup. Make states MCP Client is available on Free; scenario execution consumes the host's credits (Free currently 1,000/month). Do not enable automatic credit purchases or a recurring schedule.

## Manual scenario

1. In a new Make scenario, add MCP Client and create a connection to https://toolya-ai-backstudio.toolya.workers.dev/mcp. Use no authentication if the connection dialog offers it; Toolya does not issue credentials. If the host requires authentication or rejects this transport, stop rather than inventing a token.
2. Select the module for a direct tool call, not an AI agent. Select scale_baking_recipe and map the arguments from make-backstudio-example.json. This file is a reference fixture, NOT an importable Make blueprint.
3. Keep scheduling off. Run once with synthetic values only. Inspect the actual tool response; confirm factor approximately 0.5917159763 and rounded amounts 177.51, 118.34, 88.76.
4. Reject transport failures, tool errors and missing output; do not write downstream on failure. No downstream destination is enabled in the initial setup.
5. Users may optionally map successful output to their own spreadsheet, recipe database or other authorized destination; separate consent and mapping are required. Do not send sensitive data. Remove the scenario and named connection to disconnect.

## Verification and release

Reference fixture checked against the round-pan geometry offline. Native Make connection, module mapping, and scenario export/import have not been tested; no authenticated Make workspace established. Do not label the JSON as a blueprint or fabricate module IDs. A genuine blueprint can be exported from a tested scenario using Make's official export feature. No scenario created or activated, no credits consumed, no publication to Make's template gallery.

Sources (2026-12-10):
- https://apps.make.com/c5ZhYquO55e90hoCJ0rzt
- https://www.make.com/blog/mcp-vs-api
- https://www.make.com/en/pricing
- https://help.make.com/blueprints

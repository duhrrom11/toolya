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

## Clipboard example

[Download the two-module clipboard example](https://toolya.app/everywhere/automation/Toolya-Make-Clipboard-1.0.json). Open the JSON as text, copy the full content, and paste into an empty scenario canvas using Ctrl+V (or the editor's Paste action). Open and review each module, save and keep scheduling off. If the editor rejects the candidate, manually add two Tools → Set variable modules, lifetime one cycle, named factor and amounts. Map the first value using the math expression 20 * 20 / (26 * 26). In the second value, enter three mapped expressions for 300, 200 and 150 times the same factor, separated by semicolons. Inspect values on a single manual run: factor 0.5917159763; amounts approximately 177.51; 118.34; 88.76. The sample is restricted to the given round pans and amounts. Before changing literals, validate positive numeric diameters 1–100 and quantities 0–1,000,000, and change all repeated literals consistently. No general validation or rectangle/depth handling in this two-module sample; use the existing MCP option for those cases. The community-published module-export shape uses util:SetVariable2 and subflows; no native Make import/execution verified. Make Code is a paid-plan feature and deliberately excluded. No credits consumed by Toolya's local tests.

References: https://help.make.com/scenario-variables ; https://help.make.com/blueprints ; https://help.make.com/the-make-code-app-is-available ; https://community.make.com/t/how-to-add-values-to-an-array-within-a-repeater/72254

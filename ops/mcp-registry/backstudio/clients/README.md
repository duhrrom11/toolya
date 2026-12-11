# Toolya Backstudio – client integration kit v0.1.0

The existing read-only, hosted MCP calculator, no new server, API key, account or local Toolya runtime. Official Registry: https://registry.modelcontextprotocol.io/v0.1/servers/io.github.duhrrom11%2Ftoolya-backstudio/versions/0.1.0. Website: https://toolya.app/tools/baking/. Toolya use is free; your host/model may require its own access, subscription or quota. Respect administrator policy. Never overwrite an existing client config; merge the named entry only. No automatic trust, tool approvals, sign-in or model use is required by these files. Public documentation: https://toolya.app/en/privacy-backstudio-ai.html and https://toolya.app/en/terms-backstudio-ai.html. No source-code redistribution license is granted. No claim that these integrations appear in external marketplaces.

## Gemini CLI
Install the local folder containing gemini-extension.json and GEMINI.md with `gemini extensions install ./gemini` from this directory. Review the consent prompt. Alternatively `gemini mcp add --transport http toolya-backstudio https://toolya-ai-backstudio.toolya.workers.dev/mcp`. Choose either extension or standalone registration, not both. `gemini mcp list` checks connection. The test job attempts the official CLI connection without a Google login or model call. To remove an installed extension use `gemini extensions uninstall toolya-backstudio`, or remove only the standalone server with `gemini mcp remove toolya-backstudio` in the same scope. Source: https://geminicli.com/docs/tools/mcp-server/ and https://geminicli.com/docs/extensions/reference/.

## VS Code / GitHub Copilot
Open the registry item for review: https://vscode.dev/redirect?url=vscode%3Amcp%2Fby-name%2Fio.github.duhrrom11%2Ftoolya-backstudio . This depends on your configured MCP gallery; if absent, add an HTTP server via Chat: Open Customizations > MCP Servers > Add Server or merge vscode-mcp.json into the appropriate existing MCP configuration. Accept only if allowed by your administrator. Remove the named server via MCP management. Source: https://code.visualstudio.com/api/extension-guides/ai/mcp .

## OpenClaw
With your own configured Gateway, use `openclaw mcp add toolya-backstudio --url https://toolya-ai-backstudio.toolya.workers.dev/mcp --transport streamable-http --include scale_baking_recipe`. Probe with `openclaw mcp doctor toolya-backstudio --probe`. Or merge openclaw-config.json into existing config. No change to approval posture, no new Gateway, no background automation. Source: https://docs.openclaw.ai/tools/mcp .

## Codex / Cline
Codex: `codex mcp add toolya-backstudio --url https://toolya-ai-backstudio.toolya.workers.dev/mcp` or merge codex-config.toml into the existing user config. Cline CLI: `cline mcp install toolya-backstudio --transport http https://toolya-ai-backstudio.toolya.workers.dev/mcp` according to current marketplace contribution format. Cline external marketplace submission remains separate, no source/metadata license grant. Sources: https://developers.openai.com/learn/docs-mcp and https://github.com/cline/marketplace/blob/main/CONTRIBUTING.md .

## n8n
Import n8n-backstudio.json into an existing n8n installation supporting the standalone MCP Client node v1.1. It is inactive and manual-trigger-only. No AI model, webhooks, schedules, credentials, or other destinations. The standalone client uses HTTP Streamable / None / scale_baking_recipe / JSON input. Edit the sample values in the node and run manually. Settings request no saved execution data, but the host may retain data according to its own settings; use no sensitive data. The example uses synthetic amounts only. Output should contain structuredContent with factor 400/676 and amounts approximately 177.51, 118.34, 88.76. Native n8n 2.50.8 import and execution were verified on 2026-12-10 in GitHub Actions run 48552464448, job 149172795748: the actual MCP response returned factor 0.591715976331361 and amounts 177.5147928994083, 118.34319526627219, 88.75739644970415. Other n8n versions remain unverified. Source: https://github.com/n8n-io/n8n-docs/blob/main/docs/integrations/builtin/core-nodes/n8n-nodes-langchain.mcpClient.md .

## Verification boundaries
Gemini CLI 0.73.0 installation and connection and n8n 2.50.8 native execution verified in isolated CI run 48552464448. Other host examples remain configuration-level, except the separately documented native Google Sheets formula tests. No external marketplace listing or personal installation verified. No paid model calls, no deployment, no change to the original OpenAI submission. Recheck each host before claiming its end-to-end compatibility. The official MCP server may apply rate limits; do not run bulk tests or automatic retries.

## Additional hosts (configuration-level, 2026-12-10)

Claude / Cowork / Claude Desktop: add a custom connector named Toolya Backstudio using `https://toolya-ai-backstudio.toolya.workers.dev/mcp` in connector settings. Free accounts allow one custom connector; organizational policy applies. No OAuth credentials required by Toolya. Review tool permissions; remove the named connector to disconnect. Source: https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp .

LM Studio: merge lmstudio-mcp.json into the existing MCP settings (Program > Install > Edit mcp.json). Keep tool confirmation enabled. Source: https://github.com/lmstudio-ai/docs/blob/main/0_app/2_mcp/index.mdx .

LibreChat: add a remote MCP in MCP Settings with Streamable HTTPS, or merge the named entry from librechat-mcp.yaml into existing administrator configuration. Source: https://www.librechat.ai/docs/features/mcp .

Flowise: add Custom MCP to an Agent node, paste flowise-mcp.json into MCP Server Config, refresh available actions and select only scale_baking_recipe. Keep security checks enabled. Source: https://docs.flowiseai.com/tutorials/tools-and-mcp .

OpenCode: merge opencode-mcp.json into the current documented MCP servers configuration; older versions may use a different nesting. Review permissions and inspect the server in /mcps. Source: https://opencode.ai/docs/mcp-servers .

These are opt-in configuration examples, not marketplace listings or verified host executions. No account changes, model calls, new hosting or source redistribution license. Existing host and model costs may apply. Remove only the named entry to undo installation.

## Home Assistant and Apple Shortcuts

See [Home Assistant](home-assistant.md) for a native MCP client setup and six link-only dashboard cards. See [Apple Shortcuts](apple-shortcuts.md) for a manual Siri web launcher. Both are opt-in, no new hosting, and require real host acceptance before claiming full compatibility. No sensor sync or direct Shortcuts calculation implemented.

## Spreadsheet and Make integrations

See [Google Sheets](google-sheets.md), [Excel](excel.md) and [Make](make.md). Backstudio workbook 1.1 is a public German-language XLSX download with 14 local calculation tests and equivalent 14 native Sheets formula tests. The operator confirmed the [native Google Sheets copy](https://docs.google.com/spreadsheets/d/1O5YNyrD-kbenMjEB8weeAMuHllE85AwMcBtVwYH_Cvs/copy) works with a separate Google account on 2026-12-11. Native Microsoft Excel execution and direct Sheets XLSX import remain unverified. Version 1.0 remains available as an archive. Make uses its native MCP Client; the sample JSON is a reference fixture, not an importable blueprint. No Make account or native runtime test established. No scheduled execution or credit purchases.

## Zapier

See [Zapier](zapier.md) for native MCP Client beta connection instructions and a reference fixture. No Zapier account, verified Free entitlement, actual Zap execution or catalog publication. No automatic schedules or paid features enabled.

## Automation downloads 1.0

See [automation templates](automation.md) for the unchanged native-tested MCP workflow, separate offline n8n batch workflow, Make clipboard example and paste-ready Zapier step. Native Make/Zapier acceptance is not established. The new offline code and local checks require no account or external calls; host usage limits apply. See release CI for native offline n8n evidence. No marketplace publication or automatic activation.

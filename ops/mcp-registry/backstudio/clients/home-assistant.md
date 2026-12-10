# Home Assistant — Toolya Everywhere

Two opt-in integrations, no custom component, HACS, new hosting, Home Assistant Cloud subscription or Toolya key. No personal installation performed. Host/AI model costs are separate; an existing compatible local AI agent can avoid paid model calls.

## Dashboard

Add a manual card to an existing user-managed dashboard (do not take over a default dashboard solely for this). Paste the JSON object in home-assistant-dashboard.json into its YAML editor (JSON is a YAML 1.2 subset), or create equivalent native grid/button cards. Six links open canonical Toolya pages on explicit tap. No entities, scripts, automations, iframe, credentials or sensor values are included. Remove the card to undo. Browser login may be necessary for account-based tools.

## Voice / AI

In Settings > Devices & services > Add integration choose Model Context Protocol Client (not MCP Server). Enter https://toolya-ai-backstudio.toolya.workers.dev/mcp . No Toolya OAuth credentials are required. Enable the Toolya AI tool set only in an existing compatible conversation agent, optionally a locally hosted model supporting tools. Do not enable additional device-control permissions for Toolya. Home Assistant refreshes the tool list periodically (official documentation: 30 minutes); users should respect endpoint quotas. To disconnect, disable that tool set and remove the named client integration.

Acceptance: with non-sensitive sample data, ask the agent to scale 300 g, 200 g, 150 g from a 26 cm to 20 cm round pan with equal depth; expect approximately 177.51 g, 118.34 g, 88.76 g. Verify the actual tool call rather than trusting a model-generated answer. Test invalid dimensions and visible failure. Dashboard acceptance: six cards render and open only their specified URLs. Real Home Assistant execution not verified; no user installation needed for repository preparation.

## Meter readings (future)

Do not send sensor values or Home Assistant access tokens to the public Backstudio MCP endpoint. Meter sync requires an independently reviewed account-scoped write contract, explicit opt-in, unit and timestamp validation, deduplication, credential revocation, and isolated tests against a non-production environment. No live sensors, cloud writes, scheduled jobs or new permissions in this package.

Sources:
- https://www.home-assistant.io/integrations/mcp/
- https://www.home-assistant.io/dashboards/button/
- https://www.home-assistant.io/dashboards/actions/
- https://www.home-assistant.io/dashboards/grid/

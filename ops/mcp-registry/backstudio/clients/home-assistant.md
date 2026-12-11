# Home Assistant — Toolya Everywhere

Two opt-in integrations, no custom component, HACS, new hosting, Home Assistant Cloud subscription or Toolya key. No personal installation performed. Host/AI model costs are separate; an existing compatible local AI agent can avoid paid model calls.

## Dashboard

Add a manual card to an existing user-managed dashboard (do not take over a default dashboard solely for this). Paste the JSON object in home-assistant-dashboard.json into its YAML editor (JSON is a YAML 1.2 subset), or create equivalent native grid/button cards. Six links open canonical Toolya pages on explicit tap. No entities, scripts, automations, iframe, credentials or sensor values are included. Remove the card to undo. Browser login may be necessary for account-based tools.

## Voice / AI

In Settings > Devices & services > Add integration choose Model Context Protocol Client (not MCP Server). Enter https://toolya-ai-backstudio.toolya.workers.dev/mcp . No Toolya OAuth credentials are required. Enable the Toolya AI tool set only in an existing compatible conversation agent, optionally a locally hosted model supporting tools. Do not enable additional device-control permissions for Toolya. Home Assistant refreshes the tool list periodically (official documentation: 30 minutes); users should respect endpoint quotas. To disconnect, disable that tool set and remove the named client integration.

Acceptance: with non-sensitive sample data, ask the agent to scale 300 g, 200 g, 150 g from a 26 cm to 20 cm round pan with equal depth; expect approximately 177.51 g, 118.34 g, 88.76 g. Verify the actual tool call rather than trusting a model-generated answer. Test invalid dimensions and visible failure. Dashboard acceptance: six cards render and open only their specified URLs. Real Home Assistant execution not verified; no user installation needed for repository preparation.

## Local meter reading blueprints (1.0)

Two downloadable native YAML blueprints, no custom component, HACS, token, Toolya endpoint or account synchronization. Designed for existing Home Assistant 2026.11.3 or later; exact tested runtime is recorded in release CI. Install neither a new app nor a new sensor merely for this integration. Download or import the versioned file after review.

- [Manual snapshot script](https://toolya.app/everywhere/home-assistant/Toolya-Meter-Snapshot-1.0.yaml): manually run to show one local persistent notification.
- [Daily snapshot automation](https://toolya.app/everywhere/home-assistant/Toolya-Meter-Daily-1.0.yaml): optional time trigger (default 20:00 local HA time), initial_state false on startup, mode single. Keep disabled until tested; enable deliberately after review. Restart/reload starts it disabled again. No scheduled upload.

In Settings > Automations & scenes > Blueprints, import the relevant file URL; alternatively place the downloaded YAML under config/blueprints/script/toolya or config/blueprints/automation/toolya and reload. Create the script or automation from the blueprint. Select exactly one cumulative sensor and matching meter kind. Do not select daily-resetting counters, net-export meters, instantaneous power/flow, or another meter's sensor. Electricity requires device class energy and kWh; water/gas require matching device class and m³. All require state class total or total_increasing. No automatic unit conversion. If your integration does not expose these attributes, do not bypass the checks. The user must verify that the counter is cumulative and belongs to the intended meter.

Run manually with a synthetic or non-sensitive reading first. In the local HA notification panel inspect the JSON (status, kind, date, value, unit, reported_at_utc). Numeric values are finite and 0–1e9; unknown/unavailable, wrong type/unit, invalid range, and reports older than 24 hours or in the future produce a status-only result, replacing any previous result for that sensor. Report timestamp is HA state report time, not guaranteed physical measurement time; date is UTC, not local billing date. Cached/restored reports can look fresh. Verify actual sensor reading and date before manual entry into Toolya's existing meter tool. Never copy a failed status as zero. Check local date and handle replacements explicitly; do not merge meters, assume continuity or import multiple same-date readings into the future calculator. The notification is a single latest snapshot, not a historical log. Do not claim automatic sync.

Privacy: notification contents and traces may be stored by your HA instance, visible to authorized HA users and included in backups. HA remote access/third-party notification forwarding are controlled by your existing setup; the blueprints themselves invoke only persistent_notification.create, no network service, mobile push, device control, webhook, HTTP action, AI model or cloud write. The notification id derives from the selected local entity id, which is not included in the exported JSON. Do not share real meter readings externally without consent. On removal disable/delete the automation and script, dismiss their notifications, and delete unused blueprints; review retained traces/backups. No personal installation or production sensor access by Toolya.

Validation: CI loads both blueprints with a synthetic configuration in Home Assistant 2026.11.3, checks the exact action sequence using the native script engine and synthetic states with the notification action intercepted (no persistent writes), and rejects bad inputs. Native UI import, physical sensor integration and scheduled trigger delivery are not asserted by these tests. See PR/run evidence before making compatibility claims.

## Account synchronization (future, blocked)

Do not send sensor values or Home Assistant access tokens to the public Backstudio MCP endpoint. Meter sync requires an independently reviewed account-scoped write contract, explicit opt-in, unit and timestamp validation, deduplication, credential revocation, and isolated tests against a non-production environment. The four-calculator MCP draft is also not a write API; its independent hosting release gate remains open. No live sensors, cloud writes, actual scheduled jobs or new permissions were accessed or created by Toolya.

Sources for local blueprints:
- https://www.home-assistant.io/docs/blueprint/schema/
- https://www.home-assistant.io/docs/automation/using_blueprints/
- https://www.home-assistant.io/docs/automation/yaml/
- https://www.home-assistant.io/docs/templating/states/
- https://www.home-assistant.io/integrations/persistent_notification/
- https://www.home-assistant.io/integrations/utility_meter/

Sources:
- https://www.home-assistant.io/integrations/mcp/
- https://www.home-assistant.io/dashboards/button/
- https://www.home-assistant.io/dashboards/actions/
- https://www.home-assistant.io/dashboards/grid/

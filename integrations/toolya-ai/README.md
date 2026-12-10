# Toolya AI – Backstudio pilot v0.1.0

Review-only integration, not installed or listed in any AI marketplace. No account, paid API, analytics, production database or website changes. The operator created the dedicated Worker at toolya-ai-backstudio.toolya.workers.dev; no MCP code deployed or live service verified. One deterministic tool scales between round and rectangular straight-sided pans, preserving the original units of ingredient amounts. The local skill and MCP server share the same pure calculator. Its math is regression-tested against the existing public calculator; the existing website implementation is deliberately not refactored in this pilot.

## Local skill (no dependencies)
Copy the complete skills/toolya-backstudio directory into a compatible host's skill folder after review. Read SKILL.md. Optional calculator requires Node.js and accepts JSON on stdin. No network or storage. Hosts without execution can use the documented formula.

## MCP (review only)
Node.js 24+. Install the isolated pinned SDK dependencies using npm ci --ignore-scripts after review. The exact lock was obtained from an isolated CI build. The CI audits the full dependency graph and checks declared licenses; public distribution still requires a licensing decision and the release gates below. Run npm test in this directory. For local MCP use node stdio.mjs with an absolute path in the host configuration. The SDK handles protocol negotiation. For remote MCP, worker.mjs is a web-standard adapter; it requires an explicitly configured verified HTTPS host (TOOLYA_MCP_HOST). It rejects credentials, foreign origins, other routes and oversized bodies. The dedicated wrangler.toml prepares deployment to the operator-provided host only. cloudflare-entry.mjs requires the provider rate-limit binding, uses a fixed non-personal key (60 requests/minute per location, approximate) and exposes a minimal GET health response. No storage, AI binding, custom domain, secrets, or logs are configured. The account-wide Free request limit remains shared; this is not a global rate cap. A provider-specific runtime, quota, abuse and legacy/modern client compatibility check must precede public use. No remote endpoint is claimed.

## Release gates
1. Isolated core and actual SDK client integration tests, exact dependency lock/audit, declared license check and distribution license review. No rights to redistribute Toolya source are granted by this pilot.
2. Operator confirmed Workers Free and provided host. Run the separate local workerd test against the bundled code. Before any deployment confirm the actual account is still Free, no paid resources, and no existing worker is modified. Use the reviewed deployment branch, not main or an arbitrary feature branch; disable preview builds. Check actual remote SDK handshake after deployment and roll back on failure. Shared quota remains a risk.
3. Verify ownership, platform requirements, user-facing value, privacy policy and distribution rights. Each external listing/submission requires its own grant.
4. Measure opt-in human website usage separately from AI tool calls; no tracking change or mandatory navigation in this pilot.

References: https://agentskills.io/specification ; https://ts.sdk.modelcontextprotocol.io/v2/testing ; https://ts.sdk.modelcontextprotocol.io/v2/serving/web-standard ; https://developers.cloudflare.com/workers/platform/limits/ .

## Pilot deployment request — 2026-12-10

Operator confirmed Workers Free, dedicated production branch, isolated build root, gated build/deploy commands and disabled preview builds. Runtime code/config remains exactly the tested commit aa4047aba2a6b8f9cdb850451d120182ec81fa93 ([pilot CI](https://github.com/duhrrom11/toolya/actions/runs/48484875714), [overall CI](https://github.com/duhrrom11/toolya/actions/runs/48484875742)). This documentation-only commit requests the first dedicated Worker build via the configured Git integration. It is not proof of deployment or external interoperability. No changes to main, website or database. No marketplace submission.

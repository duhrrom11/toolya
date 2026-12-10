# Toolya AI – Backstudio pilot v0.1.0

Review-only integration, not installed or listed in any AI marketplace. No account, paid API, analytics, production database or website changes. No actual remote hostname or deployment provisioned. One deterministic tool scales between round and rectangular straight-sided pans, preserving the original units of ingredient amounts. The local skill and MCP server share the same pure calculator. Its math is regression-tested against the existing public calculator; the existing website implementation is deliberately not refactored in this pilot.

## Local skill (no dependencies)
Copy the complete skills/toolya-backstudio directory into a compatible host's skill folder after review. Read SKILL.md. Optional calculator requires Node.js and accepts JSON on stdin. No network or storage. Hosts without execution can use the documented formula.

## MCP (review only)
Node.js 24+. Install the isolated pinned SDK dependencies using npm ci --ignore-scripts after review. The exact lock was obtained from an isolated CI build. The CI audits the full dependency graph and checks declared licenses; public distribution still requires a licensing decision and the release gates below. Run npm test in this directory. For local MCP use node stdio.mjs with an absolute path in the host configuration. The SDK handles protocol negotiation. For remote MCP, worker.mjs is a web-standard adapter; it requires an explicitly configured verified HTTPS host (TOOLYA_MCP_HOST). It rejects credentials, foreign origins, other routes and oversized bodies. No provisioning or automatic deployment is configured. A provider-specific runtime, quota, abuse and legacy/modern client compatibility check must precede public use. No remote endpoint is claimed.

## Release gates
1. Isolated core and actual SDK client integration tests, exact dependency lock/audit, declared license check and distribution license review. No rights to redistribute Toolya source are granted by this pilot.
2. Free-plan account and hard-limit/abuse preflight, Workers runtime tests, real client interoperability. Only then consider a remote deployment.
3. Verify ownership, platform requirements, user-facing value, privacy policy and distribution rights. Each external listing/submission requires its own grant.
4. Measure opt-in human website usage separately from AI tool calls; no tracking change or mandatory navigation in this pilot.

References: https://agentskills.io/specification ; https://ts.sdk.modelcontextprotocol.io/v2/testing ; https://ts.sdk.modelcontextprotocol.io/v2/serving/web-standard ; https://developers.cloudflare.com/workers/platform/limits/ .

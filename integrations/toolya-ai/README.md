# Toolya AI – Backstudio pilot v0.1.0

Review-only integration, not installed or listed in any AI marketplace. No account, paid API, analytics, production database or website changes. No actual remote hostname or deployment provisioned. One deterministic tool scales between round and rectangular straight-sided pans, preserving the original units of ingredient amounts. The local skill and MCP server share the same pure calculator. Its math is regression-tested against the existing public calculator; the existing website implementation is deliberately not refactored in this pilot.

## Local skill (no dependencies)
Copy the complete skills/toolya-backstudio directory into a compatible host's skill folder after review. Read SKILL.md. Optional calculator requires Node.js and accepts JSON on stdin. No network or storage. Hosts without execution can use the documented formula.

## MCP (review only)
Node.js 24+. Install the isolated pinned SDK dependencies with scripts disabled after dependency review. The dependency lock must be resolved and audited before distribution; until then do not distribute or deploy this package. Run npm test in this directory. For local MCP use node stdio.mjs with an absolute path in the host configuration. The SDK handles protocol negotiation. For remote MCP, worker.mjs is a web-standard adapter; it requires an explicitly configured verified HTTPS host (TOOLYA_MCP_HOST). It rejects credentials, foreign origins, other routes and oversized bodies. No provisioning or automatic deployment is configured. A provider-specific runtime, quota, abuse and legacy/modern client compatibility check must precede public use. No remote endpoint is claimed.

## Release gates
1. Isolated core and actual SDK client integration tests, dependency lock/audit and license review.
2. Free-plan account and hard-limit/abuse preflight, Workers runtime tests, real client interoperability. Only then consider a remote deployment.
3. Verify ownership, platform requirements, user-facing value, privacy policy and distribution rights. Each external listing/submission requires its own grant.
4. Measure opt-in human website usage separately from AI tool calls; no tracking change or mandatory navigation in this pilot.

References: https://agentskills.io/specification ; https://ts.sdk.modelcontextprotocol.io/v2/testing ; https://ts.sdk.modelcontextprotocol.io/v2/serving/web-standard ; https://developers.cloudflare.com/workers/platform/limits/ .

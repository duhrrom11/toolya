# Toolya Backstudio — MCP Registry submission draft

Metadata for the existing hosted read-only calculator, not a new server, package, deployment or marketplace release. The server name uses the existing GitHub account namespace to avoid DNS or Worker changes. The manifest contains only public data. No package is distributed and no new source-code license is granted. The runtime remains on its separate release branch; this draft must not be copied to that branch to trigger a deployment.

Official reference: https://github.com/modelcontextprotocol/registry/blob/main/docs/modelcontextprotocol-io/remote-servers.mdx
Validation: https://github.com/modelcontextprotocol/registry/blob/main/docs/reference/api/official-registry-api.md
Authentication and GitHub Actions: https://github.com/modelcontextprotocol/registry/blob/main/docs/modelcontextprotocol-io/github-actions.mdx

The isolated PR check calls the official non-publishing validation endpoint and checks the exact registry name and public links. A successful check is not a registry listing. Check availability again immediately before publication.

After separate operator approval, prefer a manually triggered GitHub Actions publishing job using GitHub OIDC on the reviewed default branch, no PAT, no machine installation, no scheduled or tag-triggered publication. Use a fixed official publisher release, verify its published integrity and preferably Sigstore provenance, validate the exact manifest, reconcile any existing record, publish exactly once, read back the name/version/remote URL and active status from the registry, and keep a rollback/deprecation procedure. Do not publish from a PR or use a stored registry credential. Recheck the public endpoint and shared Workers Free quota before listing. The registry catalogs metadata; it does not install Toolya in every host or guarantee user acquisition. No changes to the OpenAI review submission.

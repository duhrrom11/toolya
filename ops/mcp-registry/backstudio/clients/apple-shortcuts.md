# Apple Shortcuts / Kurzbefehle — Toolya Backstudio

Status: manual setup documented; Apple-device execution and signed distribution not verified. No new server, native app, paid developer membership, account modification or credentials.

## Available now: Siri web launcher (DE/EN)

1. Open Apple's Shortcuts app and create a shortcut.
2. Add the URL action with https://toolya.app/tools/baking/.
3. Add Open URLs, using the URL from step 2.
4. Name it Toolya Backstudio. Run manually first, then optionally say "Siri, Toolya Backstudio" or add it to the Home Screen.
5. The shortcut opens the existing web tool; it does not calculate in Shortcuts or transmit recipe values.

Remove the named shortcut to uninstall. No recurring automation, clipboard access, or permissions beyond opening the website.

## Direct calculation: candidate, not released

Apple Shortcuts supports JSON POST requests using Get Contents of URL. The current public Toolya MCP endpoint is https://toolya-ai-backstudio.toolya.workers.dev/mcp, not a confirmed REST endpoint. Do not treat it as a simple REST API. Before distribution, verify the actual server transport, initialization, session handling, content negotiation, response format and error behavior. Prefer a reusable existing calculation contract; do not add a second server or duplicate calculation logic solely for this client. No bulk probes or production writes.

Acceptance: synthetic 26 cm to 20 cm round pans, equal depth, amounts [300,200,150], factor 400/676, amounts approximately [177.51,118.34,88.76]; verify invalid dimensions, timeout and server errors are visibly rejected. Test on real Apple hardware; no user data in fixtures. No automatic Siri or Apple Intelligence integration claim.

## Distribution

An Apple device owner can create and share the tested shortcut via an iCloud link or export for Anyone using Apple's validation process. Do not fabricate an iCloud link or distribute unsigned files as installable. No device or Apple account access established in this task.

Sources:
- https://support.apple.com/guide/shortcuts/open-create-and-run-a-shortcut-apda283236d7/ios
- https://support.apple.com/en-lamr/guide/shortcuts/apd58d46713f/ios
- https://support.apple.com/en-euro/guide/shortcuts-mac/apdf01f8c054/mac

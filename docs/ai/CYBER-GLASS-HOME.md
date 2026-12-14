# Toolya Cyber Glass homepage

Operator decision 2026-12-14: use the approved dark neon/glass homepage direction as the only homepage appearance. All "start for free" CTAs lead to the twelve actual tools via #toolDiscovery; no account prompt before selection. Existing per-tool appearance preferences remain independent.

- DE and EN home pages share one scoped CSS file; the existing shared wordmark, both existing approved mascot artworks, actual catalog, favourites, public guides, dashboard link, FAQ, SEO metadata, consent and login are retained.
- The cityscape is a locally authored SVG interpretation of the supplied reference, not a pixel-identical recreation. The dashboard illustration is explicitly decorative and contains no live user data. No unimplemented video or pricing feature is advertised.
- Existing responsive transparent mascot WebPs are copied as identical Git blobs to content-addressed paths, with SHA-256 manifest and exact public-cache allowlist. No original files changed.
- Hover-only button light sweep, reduced-motion support, keyboard focus, responsive layout and fixed dark page from first paint.
- The previous per-tool light/dark/system preference stays available and does not change the homepage.
- Release only after existing CI and isolated browser tests, visual review of actual screenshots and production deployment verification; no database or auth changes, no added paid services. The one-time historical visual comparison records intentionally changed artwork/layout; candidate-to-identical-candidate pixel checks, catalogue, exact asset bytes, performance, cache privacy and interaction assertions remain. 

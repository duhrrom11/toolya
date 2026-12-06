# Automatic public translation (draft)
 
## Scope
Existing DE/EN app language, account state, brand assets and URLs stay unchanged.
The automatic generator consumes only explicitly allowed checked-in public copy
from the existing i18n quality registry (12 routes). Health, estate, privacy,
legal and all authenticated surfaces are excluded. Financial and technical
guide text is a candidate, not approved advice or a release.
 
## Commands
```sh
python scripts/automatic-translation/inventory.py --self-test
python scripts/automatic-translation/inventory.py
python scripts/automatic-translation/batch.py --profile large --langs fr es --limit 24
python scripts/automatic-translation/batch.py --profile large --langs fr es --all
```
The last command processes all eligible plain-text candidates, bounded to
1000 unique source strings. It is not a full-site translation: mixed markup,
unapproved surfaces, dynamic UI, link labels, metadata and accessibility copy
require separate extraction/rendering and quality checks. Large runs may need
to be split to remain within the free standard runner's time/resources.
Generated JSON and HTML are review artifacts only, never committed to public
routes by CI. Cache keys include source, model revision, locale and prompt;
the GitHub cache is disposable, not a permanent archive. No visitor downloads
a model or sends their text to an inference API.
 
## Global language switcher
The shared public switcher is integrated into the existing public marketing,
guide and platform entrypoints. It accepts only exact public routes and
per-page variants in public-language-releases.mjs, never authenticated paths.
It adds no UI if no new language is approved. The existing DE/EN controls
are retained. It does not forward query strings, and changes the existing
app locale preference only for explicit DE/EN choices.
 
A release record needs complete reviewed content, semantic/mobile/privacy
approval and SHA256 hashes matching both the current source and the actual
translated HTML file. The target must be /translated/<locale>/<page-key>/.
The tests verify route/manifest consistency and hashes; review flags are
not a substitute for actually reviewing content. Do not mark the partial
noindex previews as released. New public routes need the shared switcher
entrypoint, correct lang/dir, full navigation/accessibility, SEO checks and
all relevant tests. No release entries are currently approved.
 
## Quality
M2M100 1.2B improved some FR/ES/EN outputs but still confuses important
domain terms. Clarifying German inputs does not require target-language
catalogue maintenance. Token/script/markup checks and round-trip similarity
are advisory, not proof of semantic correctness. Preserve existing
translations; do not auto-publish generated candidates. Before enabling
any new locale, verify complete content and semantic accuracy against
the source, including account requirements, numbers, safety and actions.

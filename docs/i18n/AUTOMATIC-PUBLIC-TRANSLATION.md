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

## Existing application surface integration (development only)
The public-only inventory above remains separate from the explicit 27-key
app-owned contract (marketing and dashboard; no account or record values).
The generated-app pipeline exports the existing DE/EN source catalogues,
generates review-only FR/ES alternatives from pinned M2M100 and OPUS-MT
models and never adds approved resources by itself.

```sh
node scripts/automatic-translation/export-app-sources.mjs
python scripts/automatic-translation/generate-app-candidates.py
node --test tests/i18n/generated-app-*.test.mjs
```
The empty generated-app-releases.mjs registry is the explicit release boundary.
A future record requires approved:true, sourceSha256, outputSha256 and
surfaceReviews:{marketing:true,dashboard:true} only for actually reviewed
surfaces. The actual generated-app/<locale>.json file must match both hashes,
all exact source keys and all contract review flags. The CI rejects unregistered
files. Static home uses the same verified resource bytes without adding an
extra runtime; dashboard uses the existing i18next instance and adapter.
Both render only explicit static markup keys, exclude private/status/form
subtrees, preserve links and records and label individual translated nodes.
The dashboard reverts the overlay before an existing DE/EN switch and ignores
stale asynchronous requests. An explicit ?lang=fr or ?lang=es can request an
approved scoped label overlay, not a global new app locale. With the registry
empty this has no effect, no request and no additional language choice.

The current 14 dashboard labels and existing homepage labels are only a small
subset, not whole-surface coverage. Do not approve a surface or claim a full
app locale on the strength of the synthetic contract or layout tests. Complete
static and dynamic app-owned text coverage, consistent tool/action terminology,
actual mobile and semantic review, global preference/navigation and safe release
are still required. No runtime model or user-text transmission is introduced.

## Independent reference-source candidates (review only)
The app generator additionally runs the same pinned M2M100 1.2B model from
existing, checked-in English reference labels, never from live or user text.
This comparison can expose German compound/short-label ambiguities without
new target-language dictionaries. It retains the original German source/key,
records sourceLocale, and uses a separate reference-hash/version cache method.
Exact shared leading step numbers and presentation icons are detached and
restored from the original; changed or duplicate prefixes are rejected.
All candidates still pass the original German protected-token checks. The two
existing DE-source profiles are unchanged. All six bundles remain unapproved;
no automatic selection or semantic acceptance based on agreement is allowed.

## Additional contextual public-guide profiles (draft)
The existing contextual renderer now accepts the checked-in public registry
profiles plant-care and lent-items in addition to moving-boxes. A separate
bounded standard-runner workflow generates FR/ES review previews, using the
same pinned M2M100 and incremental memory; baseline misses are generated in
that workflow rather than requiring a separate full-guide cache run.
Whole sensitive paragraphs/list items, metadata, footers and example asides
are retained in German with a specialist-review marker. They are excluded
before either slot or mixed-sentence inference. This conservative policy is
not a guarantee that every remaining phrase is semantically correct. Existing
brand images are read only from exact per-page allowlists; original files are
never overwritten. Local previews remain noindex, with inert external and
account links, original internal anchors and no production network requests.
The report and mobile screenshots document both candidate output and withheld
blocks. No full coverage, semantic approval or new live route is implied.

## Guide quality follow-up (review only)
The lending-list copy template is translated as five separate source fields;
its four original pipe separators and field order are reconstructed without
model inference. Missing or invalid fields keep the whole authored block in
German. The contextual validator also protects Google/ICS identifiers and
keeps numeric date ordinals together. Exact German prompts clarify observed
watering and lending-direction ambiguities. These candidates require semantic
review; none are target-language dictionaries or automatic release approvals.

## Independent semantic regression comparison (draft)
The bounded semantic-regressions.py comparison validates exact public guide
source cases against the filtered slots and known template fields. Existing
English reference excerpts are checked against the registered public pages.
It compares M2M100 German/raw and active source prompts, German OPUS, M2M100
English active prompts and independent English OPUS active/reference paths.
The English-to-French and English-to-Spanish OPUS models are pinned at
3b91f0dc557f41326e3c608efe860ca8893ac844 and
f10bb6c27d33d69a18eddb2371b9a4cc0963b6c0 respectively; their upstream model
cards identify Apache-2.0. CPU weights are loaded with weights_only=True,
trust_remote_code=False, without a hosted inference endpoint. The models are
comparison-only, not a production dependency. Source roles are expressed in
active voice; synthetic contrast pairs test distinct outbound/inbound
meaning. The report retains all alternatives, exact source and prompt hashes
in the cache, structural errors, and contrast distinctness, which is not a
semantic verdict. No automatic selection, runtime changes or release approval.

## Exact reviewed regression routing (draft)
Run 47703648688 generated 148 candidates (147 structurally valid). The
contextual review preview now reuses exact source/prompt/model routes from
that comparison, reproducing the report from its versioned cache. Only the
specified public source cases are routed, with source hash and provenance
checks. FR watering action is withheld; affected inline blocks fall back to
German if their reviewed labels cannot be aligned exactly. Plain paragraphs
containing the reviewed calendar/interval sentence are reconstructed from
complete sentences, and the lending template keeps its deterministic pipes.
The English OPUS path is not a blanket replacement; the Spanish outbound
role probe still reversed the return direction, and all routes remain review
only. No runtime bundle, new language or release approval is activated.

## Consistent UI anchors and remaining lending/watering cases (draft)
The integrated guide run 47704654906 was technically green but kept eight
of 18 mixed blocks in German because model-generated action names diverged.
The next preview experiments with a single exact opaque label anchor in
four known source sentences, using pinned English OPUS source prompts.
A lost, duplicated, joined or invalid anchor fails closed. The label is
model-generated independently and restored in the original inline tag;
no target-language text is checked in. Exact remaining lending headings,
calendar/FAQ and watering sentences also receive explicit English source
prompts after the same filtered-slot check. The new candidate labels and
sentences are **unreviewed**, not semantic approvals, and the report retains
provenance and fallback reasons. The previously reviewed ES watering label
is preserved. Existing DE/EN runtime UI is not modified; consistency with
future app bundles must still be verified before release.

## Fourth public guide and targeted regression guards (draft)
Run 47705523271 restored 14 of 18 mixed blocks; two lending blocks per
language still failed exact overview-label alignment. Two additional exact
anchor sentences address this. Botanical names are preserved by a second
opaque anchor; the known plant/factory false friend is rejected. New source
prompts address the observed planting/recording and five-day date examples.
The registry-validated parking-spot full-guide review profile adds one
public page; its conservative additional specialist exclusions cover
parking duration, timers, fees, browser permissions, location, notifications
and signage. Only the remaining public copy is passed to the existing model.
No original HTML/image changes, additional languages or release approval.
The three-page series now checks 27 mobile viewport/language combinations.

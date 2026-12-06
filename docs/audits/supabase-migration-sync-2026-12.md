# Supabase-Migrationen: Abgleich Repo ↔ Produktion (2026-12-06)

Abgleich von `supabase/migrations` mit `supabase_migrations.schema_migrations` des Produktionsprojekts (nur lesend, Inhalte per md5 geprüft).

## In diesem PR erledigt

- **23 Migrationen**, die live angewendet, aber nie im Repo waren, wurden byte-genau aus der Live-Historie übernommen (19× `toolya_staging_*` RLS/Funktions-Härtung vom 13.11., Amazon-Quota/Bulk-Import, isoliertes Test-Schema, Snapshot-Revision-CAS).
- **33 Dateien** mit identischem Inhalt, aber abweichendem Zeitstempel (oder ohne Zeitstempel), wurden auf die Live-Version umbenannt. Alle Verweise in Workflows, Tests und `scripts/ci-gate-paths.py` wurden mitgezogen.
- `toolya_public_amazon_publications.sql` hat jetzt seinen Live-Zeitstempel `20261115122027`.

## Offen – braucht Entscheidung

### Inhalt weicht von Live ab (Dateien unverändert gelassen)

| Repo-Datei | Live-Version | Hinweis |
|---|---|---|
| `20261113113731_estate_read_release_v2.sql` | `20261114172617` (24 400 Zeichen) | Live deutlich größer als Repo (11 921 Bytes) |
| `20261115195000_estate_release_null_deadline_guard.sql` | `20261115191600` | Kleine inhaltliche Abweichung |
| `20261204135837_wishlist_guided_discovery.sql` | gleiche Version | Inhalt weicht leicht ab |

Diese Dateien werden von Tests (`tests/security/estate-release-v2.test.cjs`, `tests/cloud-estate.test.mjs`, `mascot-release.yml`) gelesen. Vor einer Angleichung muss geklärt werden, welcher Stand der gewollte ist.

### Im Repo, aber nie als Migration in Produktion registriert

Die Objekte existieren live (vermutlich per SQL-Editor angewendet):

- `20261113125230_estate_reporter_notifications_v2.sql`
- `20261115230000_wishlist_price_and_metadata_preservation.sql`
- `20261115234000_amazon_enrichment_attempt_limits.sql`
- `20261116020000_unlimited_toolya_admin_amazon_enrichment.sql`

Empfehlung: nach Prüfung mit `supabase migration repair --status applied <version>` in der Historie nachtragen. Das ist ein Schreibzugriff auf Produktion und wurde **nicht** ausgeführt.

### Release-Candidate

`supabase/release-candidates/budget-household.sql` ist live als `20261129054720` angewendet. Die Datei bleibt wegen vieler Verweise (Budget-Tests, UI) am alten Ort.

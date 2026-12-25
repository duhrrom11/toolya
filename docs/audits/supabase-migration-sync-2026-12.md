# Supabase-Migrationen: Abgleich Repo ↔ Produktion (2026-12-06)

Abgleich von `supabase/migrations` mit `supabase_migrations.schema_migrations` des Produktionsprojekts (nur lesend, Inhalte per md5 geprüft).

## In diesem PR erledigt

- **23 Migrationen**, die live angewendet, aber nie im Repo waren, wurden byte-genau aus der Live-Historie übernommen (19× `toolya_staging_*` RLS/Funktions-Härtung vom 13.11., Amazon-Quota/Bulk-Import, isoliertes Test-Schema, Snapshot-Revision-CAS).
- **33 Dateien** mit identischem Inhalt, aber abweichendem Zeitstempel (oder ohne Zeitstempel), wurden auf die Live-Version umbenannt. Alle Verweise in Workflows, Tests und `scripts/ci-gate-paths.py` wurden mitgezogen.
- `toolya_public_amazon_publications.sql` hat jetzt seinen Live-Zeitstempel `20261115122027`.

## Nachtrag 2026-12-07: offene Punkte geklärt

Romi hat die Klärung freigegeben.

### Abweichende Inhalte (Repo jetzt byte-genau wie Live)

- `20261204135837_wishlist_guided_discovery.sql`: Live hatte zusätzlich `set local lock_timeout = '4s';` als erste Zeile. Ergänzt.
- `20261115195000_estate_release_null_deadline_guard.sql` → `20261115191600_estate_release_null_deadline_guard.sql`: Live ist identisch bis auf den veralteten Kopfkommentar „NOT DEPLOYED“. Der Guard ist live, Kommentar entfernt, Verweise in `mascot-release.yml` und `tests/cloud-estate.test.mjs` angepasst.
- `20261113113731_estate_read_release_v2.sql` + `20261113125230_estate_reporter_notifications_v2.sql` → `20261114172617_toolya_estate_read_release_v2.sql`: Live wurden beide Dateien als **eine** Migration angewendet (Inhalt = beide Dateien hintereinander). Zusammengeführt; `tests/security/estate-release-v2.test.cjs` lädt jetzt die eine Datei. Lokal gegen PostgreSQL 16 grün, ebenso die Null-Deadline-Assertions.

### In Produktion nachregistriert

Objekte live geprüft (Spalte `price` inkl. Check, Tabelle `wishlist_amazon_enrichment_attempts` mit RLS und ohne anon/authenticated-Rechte, aktuelle Funktionsfassungen von `commit_amazon_wishlist_scrape` und `claim_amazon_wishlist_enrichment`). Danach nur die Migrationshistorie ergänzt (entspricht `supabase migration repair --status applied`), kein Schema-Statement ausgeführt:

- `20261115230000_wishlist_price_and_metadata_preservation`
- `20261115234000_amazon_enrichment_attempt_limits`
- `20261116020000_unlimited_toolya_admin_amazon_enrichment`

### Release-Candidate

`supabase/release-candidates/budget-household.sql` ist live als `20261129054720` angewendet. Die Datei bleibt wegen vieler Verweise (Budget-Tests, UI) am alten Ort.

## Nachtrag 2026-12-21: drei Wunschlisten-Zeitstempel

Nur lesende Kontrolle der aktuellen Migrationshistorie: 67 SQL-Dateien unter
`supabase/migrations/`, 68 registrierte Live-Versionen. Die zusätzliche
Version `20261129054720` ist weiterhin der bereits dokumentierte
Release-Candidate `supabase/release-candidates/budget-household.sql`; sein
Inhalts-MD5 stimmt überein (`0b7ced02e39fe73c407c86bbb5b410a8`).

| Bisher im Repo | Live / neuer Repo-Dateiname | MD5 von Repository und Live-Historie |
|---|---|---|
| 20261207163000 | 20261207170434_wishlist_directory_owner_separation.sql | 152f96bb3d7715890304acdbcc985e64 |
| 20261207235900 | 20261207232644_wishlist_finder_enrichment.sql | 010ba418e2e76c59c67a5bad2e5f41ac |
| 20261208010000 | 20261208044404_wishlist_snapshot_renderer.sql | 3e0c34e292618eb393ad3ee1b408c660 |

Alle drei SQL-Inhalte sind unverändert; die chronologische Reihenfolge der
Dateien ist unverändert. Verweise in Amazon-CI und Finder-Admin-Dokumentation
sind auf die tatsächlich registrierten Versionen angepasst. Kein produktives
Schema-Statement, kein `migration repair`, kein Datenbank-Push und keine
Anwendung der Migrationen. Nach dem Namensabgleich decken die 67
Migrationsdateien plus der vorhandene Release-Candidate die 68 Live-Versionen
namens-/versionsseitig ab. Dieser Abgleich ist kein erneuter Inhaltsnachweis
für die übrigen 64 Migrationen und keine Produktivschema-Gesamtabnahme.

## Nachtrag 25.12.2026

Zwei Funktionskorrekturen wurden mit Freigabe des Betreibers angewendet. Die Dateien tragen die registrierte Version:

| Version | Datei |
|---|---|
| 20261225014059 | connect_expense_input_integrity.sql |
| 20261225015817 | amazon_bulk_preview_source_integrity.sql |

Vorher und nachher wurde der Quelltext der Funktionen per Prüfsumme verglichen. Rechte unverändert, keine Datenzeilen geändert. Live sind damit 70 Versionen registriert.

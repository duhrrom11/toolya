# Budget runtime acceptance — 36 audit occurrences

Audit 46261774778, baseline 44f0883; test baseline 1b52d8a7dd1e9e21a70adf4949e159643a85c76c. Each row requires actual native Chromium dialog or DOM assertion in DE and EN. Original handlers are extracted; isolated dependencies are stubbed. Not full authenticated page E2E. Pending means not yet executed, not accepted. No approval or live claims.

| ID | Audit line | German text | English expected | DE | EN |
|---:|---:|---|---|---|---|
| 1 | 589 | Bitte bestätigen, dass die Cloud-Sicherung tatsächlich heruntergeladen und sicher gespeichert wurde. | Confirm that the cloud backup has been downloaded and stored safely. | PASS | PASS |
| 2 | 618 | Vorhandene Gerätedaten in dein Toolya-Konto übernehmen? Cloud-Daten werden niemals überschrieben. Auf gemeinsam genutzten Geräten bitte zuerst die Zugehörigkeit der Daten prüfen. | Import existing device data into your Toolya account? Cloud data will never be overwritten. On shared devices, first check who owns the data. | PASS | PASS |
| 3 | 619 | Es gibt sowohl Cloud-Daten als auch Gerätedaten. Die Cloud bleibt maßgeblich; lokale Daten werden nicht zusammengeführt oder gelöscht. Lokale Daten jetzt sichern und ausschließlich die Cloud-Daten verwenden? | Both cloud and device data exist. Cloud data remains authoritative; local data will not be merged or deleted. Back up device data now and use cloud data only? | PASS | PASS |
| 4 | 625 | Sicherung wurde zum Download angeboten. Bitte erst nach erfolgreichem Speichern bestätigen. | The backup download was offered. Confirm only after it has been saved successfully. | PASS | PASS |
| 5 | 658 | Bitte E-Mail und Passwort eingeben. | Please enter your email and password. | PASS | PASS |
| 6 | 664 | Registrierung fehlgeschlagen. Bitte Eingaben prüfen und erneut versuchen. | Registration failed. Check your entries and try again. | PASS | PASS |
| 7 | 678 | Bitte E-Mail und Passwort eingeben. | Please enter your email and password. | PASS | PASS |
| 8 | 684 | Anmeldung fehlgeschlagen. Bitte Eingaben prüfen und erneut versuchen. | Sign-in failed. Check your entries and try again. | PASS | PASS |
| 9 | 976 | Bitte nur JPG-, PNG-, GIF- oder WebP-Bilder auswählen. Bereits vorhandene Belegbilder bleiben erhalten. | Select JPG, PNG, GIF or WebP images only. Existing receipt images will be kept. | PASS | PASS |
| 10 | 985 | Die ausgewählten Belegbilder sind zusammen zu groß (maximal 4 MB). Bitte kleinere Fotos auswählen. Bereits vorhandene Belegbilder bleiben erhalten. | The selected receipt images are too large together (maximum 4 MB). Choose smaller photos. Existing receipt images will be kept. | PASS | PASS |
| 11 | 1007 | Der Browser konnte den Bildleser nicht starten. Bitte die Bildauswahl erneut versuchen. | The browser could not start the image reader. Select the images again. | PASS | PASS |
| 12 | 1015 | Ein Belegbild hat ein ungültiges Format. Bitte die Bildauswahl erneut versuchen. | A receipt image has an invalid format. Choose the images again. | PASS | PASS |
| 13 | 1039 | Das erste Belegbild konnte nicht verarbeitet werden. Bitte erneut auswählen. | The first receipt image could not be processed. Select it again. | PASS | PASS |
| 14 | 1048 | Das erste Belegbild konnte nicht geöffnet werden. Bitte erneut auswählen. | The first receipt image could not be opened. Select it again. | PASS | PASS |
| 15 | 1057 | Das erste Belegbild konnte nicht geöffnet werden. Bitte erneut auswählen. | The first receipt image could not be opened. Select it again. | PASS | PASS |
| 16 | 1065 | Ein Belegbild konnte nicht gelesen werden. Bitte die Bildauswahl erneut versuchen. | A receipt image could not be read. Choose the images again. | PASS | PASS |
| 17 | 1074 | Ein Belegbild konnte nicht geöffnet werden. Bitte die Bildauswahl erneut versuchen. | A receipt image could not be opened. Choose the images again. | PASS | PASS |
| 18 | 1127 | Die Bildanpassung ist fehlgeschlagen. Bitte das Belegfoto erneut auswählen. | Image adjustment failed. Select the receipt photo again. | PASS | PASS |
| 19 | 1181 | Bitte wähle zuerst ein Belegfoto aus! | Select a receipt photo first. | PASS | PASS |
| 20 | 1247 | Mindestens ein Belegbild konnte nicht geladen werden. Bitte Bilder erneut auswählen oder entfernen. | At least one receipt image could not be loaded. Select or remove the images again. | PASS | PASS |
| 21 | 1251 | Die Belegbilder werden noch geladen. Bitte kurz warten und erneut speichern. | The receipt images are still loading. Try saving again. | PASS | PASS |
| 22 | 1272 | Bitte Titel, gültiges Kaufdatum und einen positiven Betrag angeben! | Enter a title, valid purchase date and positive amount. | PASS | PASS |
| 23 | 1277 | Bitte gültige Garantie-, Rückgabe- und Lebensdauerwerte angeben. | Enter valid warranty, return period and useful-life values. | PASS | PASS |
| 24 | 1287 | Diese Buchung ist nicht mehr vorhanden. Die Änderungen wurden nicht gespeichert. | This transaction no longer exists. Your changes were not saved. | PASS | PASS |
| 25 | 1305 | Eine Buchung mit gleichem Datum, Titel, Betrag und Typ existiert bereits.  Trotzdem erneut speichern? | A transaction with the same date, title, amount and type already exists.  Save another copy anyway? | PASS | PASS |
| 26 | 1329 | Beleg nicht gespeichert. Bitte erneut aus dem Eingang öffnen. | Receipt not saved. Reopen it from the inbox. | PASS | PASS |
| 27 | 1437 | ⚠️ Diese Buchung wirklich löschen? | ⚠️ Delete this transaction? | PASS | PASS |
| 28 | 1439 | Vor dem Löschen die Buchungsverknüpfung lösen. | Unlink the transaction before deleting it. | PASS | PASS |
| 29 | 1658 | Keine passenden Buchungen gefunden. | No matching transactions found. | PASS | PASS |
| 30 | 1787 | Bitte gültigen Titel, positiven Zielbetrag und Startbetrag ab 0 € eingeben! | Enter a valid title, a positive target amount and a starting amount of at least €0. | PASS | PASS |
| 31 | 1814 | Sparziel löschen? | Delete this savings goal? | PASS | PASS |
| 32 | 1875 | Der QR-Code konnte nicht geladen werden. Bitte versuche es erneut. | The QR code could not be loaded. Try again. | PASS | PASS |
| 33 | 1914 | Für diesen Beleg fehlt ein gültiges Kaufdatum oder eine Garantiedauer. | This receipt lacks a valid purchase date or warranty duration. | PASS | PASS |
| 34 | 1947 | Für diesen Beleg fehlt ein gültiges Kaufdatum oder eine Garantiedauer. | This receipt lacks a valid purchase date or warranty duration. | PASS | PASS |
| 35 | 2022 | Keine Buchungen für den CSV-Export vorhanden. | No transactions available for CSV export. | PASS | PASS |
| 36 | 2051 | Keine steuerrelevanten Buchungen gefunden! | No tax-relevant transactions found. | PASS | PASS |

CI artifact budget-runtime-dialog-evidence records each language and ID, including failure. All 72 assertions required. NO-GO until appropriate acceptance.

## Executed evidence
[Run 46262601976 / job 141345466178](https://github.com/duhrrom11/toolya/actions/runs/46262601976/job/141345466178), exact head 9316bcb82c3d6c02321151453787f56c299b0fdd: all 72 distinct candidate/locale PASS lines verified. Artifact [15310394082](https://github.com/duhrrom11/toolya/actions/runs/46262601976/artifacts/15310394082). No translation defects observed within these extracted-handler, stubbed-dependency scenarios. Separate sprite performance failed: 122609 bytes saved, unchanged requests, minimum PSNR 37.65, LCP +1ms, Lighthouse score -1. No threshold change. New synchronized CI required; these results do not authorize a full release.

## Final merge evidence
#394 merged 324cc643704d142f2aa82d5692aba4c7f8335430; synchronized head 6a4ffd2fafe691f209b787c5c0e48fef7619ae27, run 46264435150 complete job inventory 35 (33 success, 2 skipped, zero failures). 72 distinct PASS lines on synchronized head, artifact 15310868780, prior attempt; rerun overall success. Full live/owner acceptance not established. Strict candidate #395 run 46265009943 (artifact 15311841395) on 067d4c52: 102 HTML, 32 EN, zero missing routes/unexpected noindex/missing sitemap, 34 views without current approval, 44 runtime candidate files; releaseReady=false. NO-GO, no approval changes.

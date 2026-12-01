# Toolya SEO- und GEO-Umsetzung

Stand 19. November 2026. Referenz auf `main`: `90c1dca1eee2f32f9e6d103021fa105ec0f8c856`. Die IDs beziehen sich auf die [SEO-Roadmap](toolya-roadmap-1.md). Die Tabelle nennt die belegten Ergebnisse und grenzt verbleibende Prüfungen ein.

| Punkte | Belegter Stand | Bezug |
| --- | --- | --- |
| R00 | Master-Audit, SEO-Roadmap und dieser versionierte Umsetzungsstand liegen vor. | [Master-Audit](toolya-master-audit.md) · [Roadmap](toolya-roadmap-1.md) |
| R01 | Die reproduzierbare URL-Inventur vom 19. November umfasst 53 HTML-Dateien und 88 Live-URLs. Sie vergleicht die 66 im Master-Audit einzeln aufgeführten HTML-Routen mit den aktuellen Antworten. | [JSON-Inventur](toolya-seo-url-inventory.json) |
| R02–R03 | Die vollständige visuelle Baseline fehlt. Google Search Console und GA4 sind verbunden. Bing-Daten blieben für den Messbericht unbestätigt. | [Messstand](toolya-search-measurement.md) |
| R10–R15 | Drei Nachlass-Hilfsseiten und 16 ältere Wunschlisten-Routen liefern `noindex`. Die öffentliche Wunschlisten-Detailansicht behält den Canonical des Verzeichnisses. Eigentümer-Löschung und Entzug der Sichtbarkeit wurden isoliert geprüft. Die 16 Alt-Routen sind einzeln [klassifiziert](toolya-wishlist-altrouten.md). Die fachliche Datenschutz- und Affiliate-Prüfung bleibt offen. | [PR #175](https://github.com/duhrrom11/toolya/pull/175) · [PR #176](https://github.com/duhrrom11/toolya/pull/176) |
| R15 – Sitemap-Schutz | Ein CI-Test prüft die öffentlichen Canonicals und die `noindex`-Grenze für Tool-, Konto- und Admin-HTML. Der öffentliche Wunschlistenfinder und seine Weiterleitungsseite sind ausdrücklich unterschieden. | [Sitemap-Test](../../tests/platform/sitemap-indexing.test.mjs) |
| R20–R21, R51 | Der frei nutzbare Backform-Rechner, die Faktorenmatrix und vier Umrechnungsbeispiele stehen auf der öffentlichen Ratgeberseite. Die Beispiele bleiben als Abschnitte auf der bestehenden URL. | [PR #175](https://github.com/duhrrom11/toolya/pull/175) · [PR #188](https://github.com/duhrrom11/toolya/pull/188) |
| R22–R24 | Interne Links zur Startseite führen auf `/`. Die zwölf Toolkarten verlinken ohne veralteten Versionsparameter auf ihre Einstiegsseiten. Die Wunschlisten-Karte auf der Startseite sowie Favoriten und zuletzt verwendete Wunschlisten im Dashboard führen direkt zum öffentlichen Verzeichnis. Der bisherige Einstieg bleibt für bestehende Links erreichbar. Alle 18 Sitemap-Ziele lieferten HTTP 200 und einen Canonical auf sich selbst. Die 13 Ratgeber-Varianten mit `index.html` bleiben erreichbar und nennen ihre Verzeichnis-URL als Canonical. Google las die Sitemap erfolgreich. Der Bing-Sitemapstatus bleibt offen. Vier aktualisierte Ratgeber wurden über IndexNow gemeldet. | [PR #195](https://github.com/duhrrom11/toolya/pull/195) · [Sitemap-Status](toolya-sitemap-status.md) |
| R25–R28 | Vorschau-Metadaten und Bilder wurden für die 18 öffentlichen Seiten live geprüft. Startseite und Impressum verwenden gemeinsame Schema-IDs. Die eigene Fehlerseite liefert HTTP 404 und verlinkt direkt zum Werkzeugfinder und zu den Anleitungen. Die 13 Ratgeber haben einen Tastatursprung zum Hauptinhalt. Eine vollständige Prüfung aller Bilder und interaktiven Bedienelemente steht aus. | [PR #175](https://github.com/duhrrom11/toolya/pull/175) · [PR #177](https://github.com/duhrrom11/toolya/pull/177) · [PR #178](https://github.com/duhrrom11/toolya/pull/178) · [PR #189](https://github.com/duhrrom11/toolya/pull/189) |
| R25 – Linkvorschauen | Die CI prüft für alle 18 Sitemap-Ziele die Open-Graph-Felder, die URL, die lokale Bilddatei und den Kartentyp. Die Vorschau des Wunschlistenfinders beschreibt die Suche im Verzeichnis und den Link zur Originalliste. | [Sitemap-Test](../../tests/platform/sitemap-indexing.test.mjs) |
| R28 / R32 – Tastatur und kleine Displays | Tool-Einstellungen bündeln Hilfe, Datensicherung und Dashboard-Optionen in benannten Abschnitten. Der Hilfe-Kurzbefehl öffnet den zugehörigen Abschnitt. Auf schmalen Displays nutzen öffentliche Wunschnamen die volle Kartenbreite. | [Browser-Prüfungen](../../tests/browser/tool-pages-ui.spec.cjs) |
| R32 – Wunschlisten-Karussell | Die laufende Vorschau lässt sich über einen sichtbaren Schalter anhalten und danach manuell durchsuchen. Bei eingeschalteter Bewegungsreduktion startet sie im manuellen Modus. Der isolierte Browser-Test prüft die Bedienung bei 375 Pixeln. | [Wunschlistenfinder](https://toolya.app/tools/wishes/public.html) |
| R30–R32 | Responsive Titelbilder und statische Tailwind-Stile wurden auf der Startseite veröffentlicht. Mobiles LCP in den dokumentierten Lighthouse-Läufen: 4,29 s vor den beiden Änderungen und 1,64 s nach ihnen. Felddaten und die vollständige Vergleichsmessung für schwere Tools fehlen. | [PR #184](https://github.com/duhrrom11/toolya/pull/184) · [PR #185](https://github.com/duhrrom11/toolya/pull/185) · [Lighthouse-Nachmessung](https://app.openseo.so/p/6eddcfc6-d4a2-403b-a689-d02bc761a969/audit?auditId=8f3bdb99-a596-4570-9689-d642aa445f3d) |
| R30 / R31 – Kopfbilder der Tools | Der gemeinsame Tool-Header lädt je nach Auswahl ein 400 × 400 Pixel großes WebP aus dem unveränderten Originalmotiv. Türkis: 1.447.847 auf 61.576 Byte. Lila: 1.467.330 auf 58.534 Byte. Die erneute Lighthouse-Messung lieferte wegen fehlender Credits nur drei Desktop-Werte. | [Neue Labormessung](https://app.openseo.so/p/6eddcfc6-d4a2-403b-a689-d02bc761a969/audit?auditId=ea1d4eb8-e997-41b2-b572-5bec28f8706f) |
| R31 – Weitere Maskottchen-Bilder | Der Ko-fi-Banner, das Ersatzbild für nicht verfügbare Profilbilder und der Ersatz bei fehlenden Bildatlanten verwenden dieselben WebP-Dateien wie der Tool-Header. Browser können die Datei im selben Seitenaufruf und auf anderen Tool-Seiten wiederverwenden. Die Originaldateien bleiben erhalten. | [Bilddateien](../../assets/toolya/headers/) |
| R30 / R31 – Startlast der Tools | Live-HTML vom 20. November: Haushaltsbuch 116.477 Byte und fünf synchrone externe Skripte, Zählerstände 70.418 Byte und zwei, Umzugskisten 65.744 Byte und vier. Die Beleg-Texterkennung im Haushaltsbuch lädt jetzt erst beim Scan. OpenSEO lieferte 0 von 20 Lighthouse-Ergebnissen. Die PageSpeed-API meldete HTTP 429 wegen ausgeschöpftem Kontingent. Mobile Zeitwerte bleiben offen. | [OpenSEO-Audit](https://app.openseo.so/p/6eddcfc6-d4a2-403b-a689-d02bc761a969/audit?auditId=6b5e4fc0-6bc7-4f69-9299-948715777ad6) |
| R31 – WG-Texterkennung | Haushaltsbuch und WG-Organisator teilen sich den OCR-Lader. Das WG-Tool fordert Tesseract erst beim Scan an. Der mobile Vorher-Nachher-Test erwartet für alle neun Tools keine Startanfragen für die geprüften PDF-, OCR- und QR-Bibliotheken. | [OCR-Lader](../../shared/toolya/receipt-ocr.mjs) |
| R31 – PDF-Bibliothek | Neun Tools (Zählerstände, Umzugskisten, Haushaltsbuch, Autokosten, Parkplatz-Merker, WG-Organisator, Tiergesundheit, Verliehene Dinge und Pflanzenpflege) laden jsPDF erst beim PDF-Export. Nach einem fehlgeschlagenen Bibliotheksdownload kann der Export erneut gestartet werden. | [PDF-Lader](../../shared/toolya/pdf-export.mjs) |
| R31 – QR-Scanner | Die Umzugskisten-App lädt die Bibliothek für den Kamerascanner erst beim Öffnen des Scanners. Nach einem Downloadfehler kann der Scanner erneut geöffnet werden. | [Umzugskisten-App](../../tools/moving/index.html) |
| R31 – QR-Erstellung | Verliehene Dinge, Pflanzenpflege, Umzugskisten, Haushaltsbuch und WG-Organisator laden die Bibliothek erst bei der QR-Erstellung. Das gilt auch für den PDF-Etikettenexport der Umzugskisten. Erzeugung im Browser und Wiederholung nach einem Downloadfehler sind isoliert geprüft. | [QR-Lader](../../shared/toolya/qr-generator.mjs) |
| R33 | Die vier priorisierten Tools wurden auf eine kontofreie Basis geprüft. Ihre gespeicherten Einträge bleiben kontogebunden. Die öffentliche Parkplatz-Anleitung erklärt die Speicherung und gibt einen Tipp für fehlende Internetverbindung. | [Entscheidung je Tool](#r33--nutzung-ohne-konto) |
| R34 | Die Startseite erklärt im Anmeldedialog, was zu tun ist, wenn ein Tool beim Aufruf gesperrt bleibt. Zehn Tool-Seiten zeigen bei der Kontoprüfung den Tool-Namen und einen Link zur öffentlichen Anleitung. Bei einer vorübergehend fehlgeschlagenen Prüfung kann man die Seite an derselben Adresse neu laden. Neun kontogebundene Apps unterscheiden danach zwischen laufendem Laden, unterbrochener Datenübernahme und fehlender Speicherbestätigung. Nach einem Lesefehler kann die Seite erneut geladen werden. Nach einem fehlgeschlagenen Speicherversuch erklärt Toolya, wie der Datenstand geprüft werden kann. Der WG-Organisator bietet nach einem Ladefehler einen erneuten Versuch an und trennt lokale Änderungen von der Online-Sicherung. Der digitale Nachlass zeigt den Öffnungsstatus und unterscheidet verschlüsselte Gerätespeicherung von bestätigter Online-Sicherung. Der Wunschlistenfinder unterscheidet vorübergehende Ladefehler von fehlenden Profilen und lässt Formulareingaben bei fehlender Speicherbestätigung stehen. | [PR #202](https://github.com/duhrrom11/toolya/pull/202) |
| R40–R48 | Die Ratgeber wurden um Beispiele, vier CSV-Vorlagen, eine Nachlass-Checkliste und Erläuterungen zur Wunschlisten-Entfernung ergänzt. Vollständige Autoren-, Quellen- und Screenshot-Prüfung sowie sensible Rechtstexte bleiben offen. | [PR #179](https://github.com/duhrrom11/toolya/pull/179) · [PR #180](https://github.com/duhrrom11/toolya/pull/180) · [PR #181](https://github.com/duhrrom11/toolya/pull/181) · [PR #182](https://github.com/duhrrom11/toolya/pull/182) · [PR #183](https://github.com/duhrrom11/toolya/pull/183) |
| R41 – QR-Musteretikett | Das druckbare Muster für Kiste 07 enthält einen scanbaren Code mit öffentlichem Sprungziel. Der Ratgeber verlinkt vom PDF-Ablauf direkt zum Muster. Die Druckansicht beschränkt sich auf das Etikett. Die Kamera-Übung braucht kein Konto. Eigene Kistenetiketten werden weiterhin im Tool erstellt. | [Musteretikett](https://toolya.app/umzugskisten/#musteretikett) |
| R43 / R47 – Verleih-Kalender | Der Ratgeber beschreibt die Kalender-Schaltflächen anhand des Tools und erklärt anhand des Akkuschrauber-Beispiels, wie eine Terminänderung in Tool und Kalender übernommen wird. | [Ratgeber](https://toolya.app/verliehene-dinge/#erinnerung) |
| R43 / R47 – Dashboard-Erinnerungen | Der Ratgeber erklärt Fälligkeit, Abhaken, Entfernen und das Verschieben durch einen neuen Eintrag anhand des tatsächlichen Dashboards. | [Dashboard-Ratgeber](https://toolya.app/toolya-dashboard/#fragen) |
| R41 – Druckvorlage für die Wohnungsübergabe | Eine leere Vorlage mit Ablesedatum, Wohnung, Zählernummer, Stand und Einheit lässt sich direkt aus dem Ratgeber drucken. | [Druckvorlage](https://toolya.app/zaehlerstaende/#druckprotokoll) |
| R41 / R47 – Korrektur von Zählerständen | Der Ratgeber beschreibt, wie eine fehlerhafte Ablesung erneut erfasst wird und welche Angaben für den Vergleich erhalten bleiben müssen. | [Zählerstand korrigieren](https://toolya.app/zaehlerstaende/#fragen) |
| R44 / R47 – Wunschlisten-Anleitung | Die Anleitung nennt die Pflichtfelder für Privatpersonen und Organisationen, zeigt zwei neutrale Beispiele und erklärt, wie eine einzelne Liste oder das gesamte Profil entfernt wird. Die internen Links und Sprungziele aller 13 öffentlichen Ratgeber wurden im Quellstand geprüft. | [Wunschlisten-Anleitung](../../amazon-wunschliste-veroeffentlichen/) · [Profilformular](../../tools/wishes/public.html#profile) |
| R47 – Bildschirmfotos | Die 13 öffentlichen Ratgeber wurden auf eingebettete Bilder geprüft. Vorhanden waren Titelmotive und ein QR-Muster. Der Backform-Ratgeber zeigt jetzt den tatsächlichen Rechner mit neutralen Beispielwerten, Alternativtext und sichtbarer Ergebnisbeschreibung. Weitere Aufnahmen sind offen. | [Backform-Rechner](https://toolya.app/backform-rechner/#rechner) |
| R44 / R47 – Bildschirmfoto zur Listenauswahl | Die Wunschlisten-Anleitung zeigt die drei echten Erstellen-Karten und den Einstieg zum Eintragen einer vorhandenen Liste. Der Ausschnitt enthält ausschließlich öffentliche Bedienelemente. | [Wunschlisten-Anleitung](https://toolya.app/amazon-wunschliste-veroeffentlichen/#erstellen) |
| R40 / R47 – Rechenannahmen | Die Beispiele erklären, wie Fahrstrecke, Rückerstattung und einzelne WG-Anteile abgegrenzt werden. | [Autokosten](../../autokosten/#kilometerkosten) · [Haushaltsbuch](../../haushaltsbuch/#monatsbudget) · [WG-Organisator](../../wg-organisator/#teilgruppe) |
| R42 / R47 – Erinnerung und Eintrag | Pflanzenpflege und Tiergesundheit verlinken zur Dashboard-Erinnerung und erklären, wo die erledigte Handlung oder der Termin dokumentiert wird. Der Dashboard-Ratgeber verlinkt zum Gießplan zurück. | [Gießplan](../../pflanzenpflege/#giessplan) · [Tiergesundheit](../../tiergesundheit/#start) · [Dashboard](../../toolya-dashboard/#schritte) |
| R47 – Bildschirmfoto der Dashboard-Erinnerung | Der Ratgeber zeigt das echte Erinnerungsformular mit einem neutralen, ungespeicherten Beispiel. | [Dashboard-Ratgeber](../../toolya-dashboard/#schritte) |
| R47 – Herausgeber | Alle 13 öffentlichen Ratgeber verlinken im Fußbereich den Herausgeber im Impressum. Ihre strukturierten Daten verwenden dieselbe Herausgeber-ID wie die Startseite. Individuelle Autorenschaft und Prüfdatum bleiben separat offen. | [Impressum](../../legal.html#betreiber) |
| R42 / R47 – Standortabfrage beim Parken | Speichervorgang und Verhalten bei verweigerter Freigabe wurden gegen den Tool-Quellcode geprüft. Der Ratgeber erklärt, wo man den Zugriff für künftige Einträge prüft. | [Parkplatz-Merker](../../parkplatz-merker/#schritte) |
| R28 / R47 – Ratgeber-Bilder und Sprungziele | Bilder und 188 interne Links der 13 öffentlichen Ratgeber wurden im Quellstand geprüft. Der Sitemap-Test erfasst auch Sprungziele auf anderen Toolya-Seiten. Der Alternativtext am Backform-Beispiel enthält das Ergebnis. Das Dashboard-Bild erläutert die Lage der Felder. Der Sitemap-Test prüft die Sprungziele und grundlegende Bildattribute. | [Sitemap-Test](../../tests/platform/sitemap-indexing.test.mjs) |
| R28 / R32 – Bedienflächen der Ratgeber | Die gemeinsame Gestaltung vergrößert die Bedienflächen für Sprunglinks und aufklappbare Bildschirmfotos. Aufklappschalter haben einen sichtbaren Tastaturfokus. Bildschirmfotos nutzen die verfügbare Breite ihres Abschnitts. Die Alternativtexte aus PR #229 wurden live geprüft. | [Ratgeber-Stile](../../parkplatz-merker/guide.css) |
| R41 / R43 / R47 – Export-Anleitungen | Zählerbericht, QR-Etiketten und Kalenderübernahme mit dem Tool-Quellcode abgeglichen. Die Ratgeber erklären den Umfang der PDF-Ausgaben und das Speichern des Kalendereintrags. | [Zählerstände](../../zaehlerstaende/#verbrauch) · [Umzugskisten](../../umzugskisten/#etiketten) · [Verliehene Dinge](../../verliehene-dinge/#erinnerung) |
| R34 / R47 – Fehlende Speicherbestätigung | Haushaltsbuch, Zählerstände und Umzugskisten erklären im Ratgeber, welche Angaben man festhält und wie man nach dem Neuladen den Bestand prüft, bevor man erneut speichert. | [Haushaltsbuch](../../haushaltsbuch/#fragen) · [Zählerstände](../../zaehlerstaende/#fragen) · [Umzugskisten](../../umzugskisten/#fragen) |
| R28 / R32 – Öffentliche Navigation | Die 18 Sitemap-Ziele lieferten am 20. November jeweils HTTP 200, eine Hauptüberschrift und eine deutsche Sprachangabe. Die isolierte Browser-Suite prüft für alle 13 Ratgeber den Tastatursprung, die Sprunglink-Höhen und die Seitenbreite bei 320 und 1280 Pixeln. | [Browser-Suite](../../tests/browser/tool-pages-ui.spec.cjs) |
| R28 / R32 – Kontrast und Tabellenfokus | Gemeinsame Ratgeberfarben geprüft: Fließtext, Links und Schaltflächentext liegen in den geprüften Kombinationen bei mindestens 6,7:1. Eingaben im Backform-Rechner erhalten eine definierte Umrandung mit 4,31:1 auf Weiß. Fünf beschriftete, horizontal scrollbar ausgelegte Tabellenbereiche erhalten denselben sichtbaren Tastaturfokus wie Links. Chromium prüft bei 320 Pixeln die zugänglichen Namen, Spaltenüberschriften, den sichtbaren Fokus und bei Überlauf das horizontale Scrollen per Tastatur. Die manuelle Screenreader-Prüfung bleibt offen. | [Ratgeber-Stile](../../parkplatz-merker/guide.css) |
| R48 – Downloads | Vier CSV-Vorlagen und die einseitige A4-Checkliste wurden geprüft. Alle vier Ratgeber erklären das Öffnen der CSV in einer Tabellen-App mit Semikolon als Trennzeichen. Die Ratgeber erklären außerdem führende Nullen bei Kistennummern und die Berechnungen für Monatsbudget und WG-Anteil. Das Zählerprotokoll enthält zwei getrennte Musterzeilen zum Zählerwechsel. | [Monatsbudget](../../haushaltsbuch/monatsbudget.csv) · [Kistenliste](../../umzugskisten/kistenliste.csv) · [Zählerprotokoll](../../zaehlerstaende/zaehlerprotokoll.csv) · [WG-Ausgaben](../../wg-organisator/wg-ausgaben.csv) · [Nachlass-Checkliste](../../digitaler-nachlass/checkliste.pdf) |
| R50, R52–R55 | Themenplan, vier Vergleichstabellen, Betreiber-Verknüpfung, `llms.txt` mit Sitemap-Test und KI-Ausgangsmessung liegen vor. Der bestehende KI-Tracker prüft wöchentlich. Bing-KI-Messwerte fehlen. | [Themenplan](toolya-seo-themenplan.md) · [PR #187](https://github.com/duhrrom11/toolya/pull/187) · [PR #189](https://github.com/duhrrom11/toolya/pull/189) · [KI-Ausgangsmessung](toolya-geo-baseline.md) |
| R60–R63 | GSC-Messstand, Sichtbarkeitsbasis und redaktionelle Entwürfe sind dokumentiert. Der 28-Tage-Vergleich ist für den 22. Dezember 2026 eingeplant. | [Messstand](toolya-search-measurement.md) · [Offpage-Basis](toolya-offpage-baseline.md) · [Entwürfe](toolya-outreach-plan.md) |
| R70–R74 | Die Roadmap behandelt diese Punkte als spätere Produktentscheidungen mit eigenen Voraussetzungen. | [Roadmap](toolya-roadmap-1.md) |

## R33 – Nutzung ohne Konto

Grundlage ist der Quellstand `e87e4d3c3a03461a7561a77c58fc2e0c3d6f08fe`. Die bestehende Toolya-Vorgabe bindet gespeicherte Tool-Einträge an ein Konto. Die frei lesbaren Anleitungen decken den öffentlichen Einstieg ab. Eine separate lokale Funktion lohnt sich nur, wenn die abgegrenzte Aufgabe eigenständig nützlich ist.

| Tool | Mögliche lokale Basis und Grenze | Entscheidung |
| --- | --- | --- |
| [Parkplatz-Merker](../../tools/parking/index.html) | Ein vorübergehender Timer oder eine Stellplatznotiz wäre abgrenzbar. GPS, Foto und Parkverlauf legen Aufenthaltsorte offen und können auf einem gemeinsam genutzten Gerät sichtbar bleiben. Timer im Hintergrund sind vom Browser abhängig. | Parkverlauf, Fotos und Koordinaten bleiben kontogebunden. Die öffentliche Anleitung erklärt, wie man sich den Stellplatz ohne Internet merkt. |
| [Zählerstände](../../tools/meters/index.html) | Eine einmalige Berechnung aus zwei Eingaben wäre möglich. Der eigentliche Nutzen liegt in der Ablesehistorie mit Zählerwechseln. Die [Anleitung](../../zaehlerstaende/) enthält ein Übergabebeispiel und eine CSV-Vorlage. | Ablesehistorie bleibt kontogebunden. |
| [Verliehene Dinge](../../tools/loans/index.html) | Leihnotizen bleiben über Wochen relevant und können Namen oder Kontaktdaten enthalten. Auf gemeinsam genutzten Geräten wäre eine dauerhafte Gastliste ein weiterer Speicherort für diese Daten. | Verleihliste, Kontakte und Inventar bleiben kontogebunden. |
| [Pflanzenpflege](../../tools/plants/index.html) | Ein einzelner Gießhinweis wäre abgrenzbar. Die Pflanzenliste lebt von Verlauf, Fotos und Pflegeeinträgen. Die [Anleitung](../../pflanzenpflege/) erklärt den Pflegeablauf öffentlich. | Pflanzenliste und Verlauf bleiben kontogebunden. |

Alle vier Apps prüfen die Anmeldung vor dem Laden der Daten. Die [bestehende Migration](../../shared/toolya/cloud-tool-adapters.mjs) verlangt bei alten Browserdaten eine bestätigte Sicherung und prüft den Kontowechsel. Bei vorhandenen Cloud-Einträgen behält sie den Cloud-Bestand und führt die Daten nicht automatisch zusammen. Durch die öffentlichen Anleitungen entstehen weder Gastdaten zum Löschen noch neue Synchronisierungskonflikte. Eine spätere Gastfunktion müsste vor ihrem Einsatz erklären, wie Einträge auf diesem Gerät gelöscht werden und ob sie in ein Konto übernommen werden können. Die Nachlass-App fällt wegen der sensiblen Daten und des abgesicherten Freigabeverfahrens nicht unter die Kandidaten.

## Browser-Abnahme vom 19. November 2026

Die isolierte Browser-Suite prüft unter anderem die Tastaturwege in den Einstellungen, den Hilfe-Kurzbefehl im Backform-Umrechner und die Wunschlisten-Karten bei 320, 768 und 1440 Pixeln. Alle 98 Tests des Laufs für PR #207 sind erfolgreich. Damit bestehen auch die elf Fälle aus dem früheren Vergleichslauf wieder.

[Aktueller Browser-Lauf](https://github.com/duhrrom11/toolya/actions/runs/44572376677) · [Früherer Vergleichslauf](https://github.com/duhrrom11/toolya/actions/runs/44558646153)

## URL-Inventur wiederholen

Führe im Git-Checkout `python3 scripts/audit-seo-urls.py > toolya-seo-url-inventory.json` aus. Mit `--offline` liest das Skript nur den Quellstand. Der Live-Lauf prüft die statischen HTTP-Antworten, einschließlich der Weiterleitungskette, HTTP- und HTML-Robots-Angaben, Schema-Typen und Verlinkungen. Eine künstliche Profil-ID prüft die Parameter-URL ohne Bezug zu einem echten Profil. JavaScript wird nicht ausgeführt und Indexstatus wird separat gemessen.

Die historische Einzelauflistung im Master-Audit enthält 66 HTML-Routen. Der damalige Gesamtwert von 69 Abrufen schließt zusätzliche Prüfungen ein. Der aktuelle Lauf prüft außerdem alle Verzeichnisvarianten der im Git-Checkout erfassten HTML-Dateien.

## R30/R31 – Externe Skripte beim Seitenstart

Vergleich der Tool-HTML-Dateien zwischen `eb1ed8a` und `67ff56c`, der zusammengefassten Änderung aus [PR #235](https://github.com/duhrrom11/toolya/pull/235) bis [PR #245](https://github.com/duhrrom11/toolya/pull/245). Gezählt wurden externe HTTPS-Adressen in statischen Script-Tags. Die letzte Spalte summiert die zuvor ermittelten Dateigrößen der verschobenen Bibliotheken vor HTTP-Kompression. Die Bibliotheken laden bei der jeweiligen Aktion. Cache, Netztransfer, dynamisch geladene Ressourcen und mobile Zeitwerte wurden in diesem Vergleich nicht gemessen.

| Tool | Externe Skripte vorher | Externe Skripte nachher | Verschobene JavaScript-Bytes |
| --- | ---: | ---: | ---: |
| Haushaltsbuch | 5 | 2 | 451.085 |
| Autokosten | 2 | 1 | 364.463 |
| Parkplatz-Merker | 2 | 1 | 364.463 |
| Zählerstände | 2 | 1 | 364.463 |
| Umzugskisten | 4 | 1 | 759.754 |
| WG-Organisator | 5 | 2 | 451.085 |
| Tiergesundheit | 2 | 1 | 364.463 |
| Verliehene Dinge | 3 | 1 | 384.390 |
| Pflanzenpflege | 3 | 1 | 384.390 |

Die neun Seiten enthalten zusammen elf statt 28 externe Skript-Tags. Ein separater Chromium-Vergleich mit simulierter Anmeldung und 390 × 844 Pixeln bestätigt, dass die 17 geprüften Startanfragen für PDF-, OCR- und QR-Bibliotheken entfallen. Beim Live-Abgleich vom 20. November 2026 stimmten alle neun HTML-Dateien mit dem Repository überein und enthielten `noindex`. Ihre Tool-Adressen stehen außerhalb der Sitemap. [Isolierter Browserlauf](https://github.com/duhrrom11/toolya/actions/runs/44721365851)

Die nächste vergleichbare Browsermessung sollte auf demselben Stand und mit identischer Gerätesimulation wiederholt werden. Für Startseite, öffentlichen Backform-Rechner und Wunschlistenfinder eignet sich der öffentliche Einstieg. Für Haushaltsbuch, Zählerstände und Umzugskisten ist eine isolierte Sitzung mit nachgebildeter Anmeldung nötig, damit die Messung die Tool-Oberfläche erreicht.

## R30 – Öffentliche Seiten im mobilen Labor und beim HTTP-Abruf

Am 20. November 2026 wurden Startseite, Backform-Rechner und Wunschlistenfinder je dreimal im isolierten Chromium bei 390 × 844 Pixeln gemessen. Der Browser lud lokale HTML-Dateien mit blockierten externen Diensten. Pro Durchlauf wurde ein neues Browserprofil verwendet. FCP misst den ersten sichtbaren Inhalt. Die LCP-Spalte erfasst den letzten beobachteten Kandidaten im festen Nachladefenster. [Browserlauf](https://github.com/duhrrom11/toolya/actions/runs/44730060834)

Am selben Tag lieferte toolya.app für dieselben drei Pfade bei je drei sequenziellen, separaten curl-Aufrufen jeweils HTTP 200. Die HTTP-Zeit bis zum ersten Byte schließt Verbindungsaufbau und den Netzwerkpfad der Arbeitsumgebung ein. Die HTTP-Gesamtzeit umfasst das HTML-Dokument. Beide HTTP-Spalten sind Mediane und bilden keinen vollständigen Seitenaufbau ab. Die Byte-Zahl bezieht sich auf den übertragenen Antwortkörper bei aktivierter HTTP-Kompression.

| Seite | Lokaler FCP (ms) | Lokaler LCP-Kandidat (ms) | Live-HTTP erstes Byte (s) | Live-HTTP Gesamt (s) | HTML-Transfer (Byte) |
| --- | ---: | ---: | ---: | ---: | ---: |
| Startseite | 120 | 120 | 3,27 | 3,31 | 18.322 |
| Backform-Rechner | 44 | 44 | 3,57 | 3,57 | 4.251 |
| Wunschlistenfinder | 84 | 84 | 3,34 | 3,34 | 5.886 |

Die Stichprobe dokumentiert den Abruf vom verwendeten Messstandort und den lokalen Browserlauf. Vorher-Nachher-Zeitwerte, ein mobiler Browserlauf gegen die Live-Seiten und CrUX-Felddaten fehlen.

## R20 und R32 – Fehlerrückmeldung im öffentlichen Backform-Rechner

Bei ungültigen Eingaben bleibt die Meldung mit Form, Feld und Prüfhinweis unter dem Rechner sichtbar. Die native Eingabeprüfung setzt den Fokus auf das erste ungültige Feld. Der isolierte Chromium-Test prüft die Meldung für eine ungültige Breite und die erneute Berechnung nach Korrektur.

## R30 – Mobiler HTML-Vergleich für drei geschützte Tools

Chromium bei 390 × 844 Pixeln mit simulierter Anmeldung, frischem Browserkontext pro Stichprobe und je drei Läufen pro Variante. Verglichen wurden die HTML-Dateien vor der Optimierung (`eb1ed8a`) mit den HTML-Dateien aus PR #259. Beide Varianten nutzten dieselben lokalen Begleitdateien und dieselbe Nachbildung der Anmeldung. Externe Dienste und Bibliotheksabrufe waren blockiert. Für den LCP-Kandidaten lief die Beobachtung bis eine Sekunde nach der bestätigten Initialisierung der Oberfläche. [Browserlauf und Rohdaten](https://github.com/duhrrom11/toolya/actions/runs/44746994458)

| Tool | FCP vorher → nachher (ms, Median) | LCP-Kandidat vorher → nachher (ms, Median) |
| --- | ---: | ---: |
| Haushaltsbuch | 104 → 92 | 104 → 92 |
| Zählerstände | 84 → 84 | 124 → 124 |
| Umzugskisten | 88 → 120 | 144 → 152 |

Die kleine Stichprobe zeigt gemischte Laborwerte. Die Auswirkung externer Bibliotheksdownloads, die Zeiten realer Anmeldungen und die Core Web Vitals im Feld bleiben offen. Die drei Live-HTML-Dateien wurden bytegleich zum getesteten aktuellen Stand abgerufen und enthielten jeweils `noindex`.

### Wiederholungsmessung für Umzugskisten

Zwölf frische Browserkontexte je HTML-Variante, mit abwechselnder Startreihenfolge und derselben mobilen Simulation. FCP-Median 70 → 64 ms (Spannweite 56–76 → 52–92 ms). LCP-Kandidat im Median 92 → 92 ms (Spannweite 80–108 → 84–136 ms). Die langsameren Mediane aus der ersten Stichprobe wiederholten sich in diesem Lauf nicht. Die Streuung und die blockierten externen Downloads begrenzen die Aussage auf diesen Laboraufbau. Als nächster R30-Schritt bleibt eine vergleichbare Messung mit aktivem Ressourcenladen im isolierten Browser. [Browserlauf und Rohdaten](https://github.com/duhrrom11/toolya/actions/runs/44747955762)

### Umzugskisten mit aktiven Bibliotheksdownloads

Sechs mobile Chromium-Läufe je HTML-Variante mit frischen Browserkontexten, wechselnder Startreihenfolge und simulierter Anmeldung. Die drei versionierten Bibliotheken für QR-Erstellung, QR-Scanner und PDF-Export waren vom CDN erreichbar. Im alten HTML wurden alle drei in jedem Lauf erfolgreich geladen. Das aktuelle HTML forderte beim Start keine davon an. Andere externe Anfragen blieben abgefangen. [Browserlauf und Rohdaten](https://github.com/duhrrom11/toolya/actions/runs/44748881625)

| Messwert | Altes HTML, Median (Spannweite) | Aktuelles HTML, Median (Spannweite) |
| --- | ---: | ---: |
| Erster sichtbarer Inhalt | 168 ms (156–296 ms) | 90 ms (68–100 ms) |
| LCP-Kandidat | 190 ms (172–312 ms) | 112 ms (108–116 ms) |

Der Vergleich erfasst den Effekt in diesem Laborszenario mit aktivem CDN und kaltem Browsercache. Zeiten auf echten Mobilgeräten und Felddaten bleiben offen. Der nächste vergleichbare R30-Schritt ist derselbe Aufbau für Haushaltsbuch und Zählerstände.

### Haushaltsbuch und Zählerstände mit aktiven Bibliotheksdownloads

Je sechs mobile Chromium-Läufe pro HTML-Variante mit frischen Browserkontexten und simulierter Anmeldung. Im alten HTML wurden die drei optionalen Bibliotheken des Haushaltsbuchs (PDF, QR, Texterkennung) und die PDF-Bibliothek der Zählerstände erfolgreich geladen. Die aktuellen Varianten luden davon beim Start keine. Die aktuellen HTML-Dateien stimmten bytegleich mit dem Live-Stand überein. [Browserlauf und Rohdaten](https://github.com/duhrrom11/toolya/actions/runs/44758740321)

| Tool | Erster sichtbarer Inhalt (Median) | LCP-Kandidat (Median) |
| --- | ---: | ---: |
| Haushaltsbuch | 154 → 68 ms | 154 → 68 ms |
| Zählerstände | 130 → 74 ms | 156 → 82 ms |

Die Werte gelten für den isolierten Laboraufbau und die CDN-Verbindung des CI-Laufs. Messwerte von echten Geräten bleiben offen. Für R30 bleibt der öffentliche mobile Live-Vergleich mit einem einheitlichen Messprofil offen.

### Öffentliche Seiten im mobilen Live-Labor

Chromium mit Pixel-7-Emulation und drei frischen Browserkontexten je URL. Der Browser rief das produktive HTML und dessen Ressourcen auf toolya.app ab. Externe Hosts und Service Worker waren gesperrt. Die Tabelle enthält Mediane aus dem Beobachtungsfenster von drei Sekunden nach dem ersten erfassten LCP-Kandidaten. [Browserlauf](https://github.com/duhrrom11/toolya/actions/runs/44760083602)

| Seite | FCP | LCP-Kandidat |
| --- | ---: | ---: |
| Startseite | 360 ms | 360 ms |
| Backform-Rechner | 248 ms | 248 ms |
| Öffentliche Wunschlisten | 112 ms | 112 ms |

Alle drei URLs lieferten HTTP 200, einen selbstreferenziellen Canonical und keine Noindex-Anweisung in HTTP-Header oder HTML. Alle stehen in der Live-Sitemap und sind laut robots.txt crawlbar. Google PageSpeed meldete eine ausgeschöpfte Quote und OpenSEO keine mobilen Ergebnisse für den jüngsten Auditlauf. CrUX-Felddaten und die Ladezeit externer Inhalte bleiben offen. Die Indexierung bei Suchmaschinen wurde mit diesem Lauf nicht geprüft.

## R43/R46/R47 – Abgleich nach Dashboard- und Backstudio-Release

Am 21. November 2026 wurden die öffentliche Dashboard-Anleitung zur Speicherung mit und ohne Konto sowie zur gemeinsamen Einkaufsliste und die Backform-Anleitung zu den aktuellen Backstudio-Schaltflächen aktualisiert. Die Plattformprüfung deckte zusätzlich auf, dass die isolierte Nachlassübergabe nach der PWA-Einführung ein Installationsskript abrief. Die feste Ressourcenliste der Seite wurde wiederhergestellt. Alle drei live abgerufenen HTML-Dateien entsprachen bytegenau dem Merge `9d460ba`. [PR #292](https://github.com/duhrrom11/toolya/pull/292) · [CI](https://github.com/duhrrom11/toolya/actions/runs/44843280258)

Die Google-URL-Prüfung vom 21. November zeigte noch keinen neuen Crawl für Umzugskisten, Backform-Rechner, Zählerstände und Verliehene Dinge. Bing-Indexstatus und Felddaten bleiben offen. Der nächste aussagekräftige SEO-Abgleich ist die erneute URL-Prüfung nach aktualisierten Crawl-Daten. Die 28-Tage-Auswertung bleibt separat vorgesehen.

## Konsolidierung des ursprünglichen PR #174 (29. November 2026)

Der folgende historische Maßnahmenstand aus #174 wird zur Nachvollziehbarkeit erhalten, nicht als heutiger Freigabestatus. Die aktuelle Dokumentation oben sowie #175–#189, #338, #344, #345 und #364 haben wesentliche Teile abgelöst. Die entfernte Maskottchen-Galerie wird nicht wiederhergestellt. Der öffentliche Backform-Rechner, 404-Seite, die Ratgeber-Beispiele, die zehn stichprobenartig geprüften privaten noindex-Routen und die gemeinsamen Website-Schema-Verweise auf den zehn geprüften Ratgeberseiten existieren im aktuellen Quellstand. Die ursprünglichen 41 Dateidiffs bleiben im Altbranch erhalten; noch nicht einzeln geprüfte Routen und Testdetails sind nicht als vollständig abgenommen zu verstehen.

<details>
<summary>Historischer Maßnahmenstand aus PR #174</summary>

# SEO- und GEO-Umsetzung

| Audit | Stand im Pull Request |
|---|---|
| T01 und T02 | 16 ältere Wishlist-Routen und drei operative Nachlass-Seiten erhalten noindex. Bestehende Routenziele und Funktionen bleiben verfügbar. Weiterleitungen oder 410 erst für nachgewiesen ersetzte bzw. eingestellte Seiten. |
| T03 | Verzeichnis als primäre Suchseite, bestehende Profil-Links behalten denselben Canonical. Individuelle Profil-Indexierung erfordert eine gesonderte Prüfung der notwendigen Veröffentlichungs- und Löschregeln. |
| T04 | Öffentlicher Backform-Rechner, Faktorenmatrix, Rechenbeispiele und mobile Browserregression. |
| T05 | OpenSEO meldet keine verbundenen Search-Console-Konten. Bestehende Admin-Integration im Repository verwendet separat verwaltete Zugangsdaten. Benötigt autorisierte Live-Daten von Google und Bing. |
| T06 und T07 | Kontextlinks für verwandte Anleitungen, zentrale Startseiten-URL im Markenlink und beschreibende H1. |
| T08 | Mobilmessung und Ersatz des Tailwind-Laufzeitskripts stehen aus. Styles der Tool-Oberflächen müssen vor der Umstellung vollständig abgedeckt werden. |
| T09 | Gemeinsame stabile WebSite-ID auf Startseite, Anleitungen und Verzeichnis. |
| T10 | Eigene 404-Seite mit Rückwegen zur Startseite und zu den Anleitungen. |
| T11 | Druckbares Umzugsetikett und Zählerübergabemuster. Das Musteretikett enthält Beispieldaten; den eigenen scanbaren QR-Code erstellt das vorhandene Tool. Zusätzliche Bilder und Social-Vorschauen stehen aus. |
| T12 | Regionale Auswertung und Übersetzungen abhängig von Suchdaten. |

Die 13 Anleitungen enthalten zusätzliche konkrete Antworten, Rechenbeispiele oder Vorlagen. Für tatsächliche Indexierung, Rankings, Web Vitals und KI-Zitierungen sind Messungen nach dem Release notwendig. Externe Ansprache und Veröffentlichung von Profilen sind gesonderte Schritte.

</details>

## 2026-12-01 – Änderung der Indexierungsstrategie (#429)

Die zehn regulären Tool-Einstiegsseiten sind als öffentliche Funktionsübersicht mit Soft-Login vorgesehen; sie erhalten index,follow, einen selbstreferenziellen Canonical, Social-Metadaten und einen Sitemap-Eintrag. Der öffentliche Beschreibungstext enthält keine Nutzerdaten und bleibt auch bei der Anmeldeprüfung sichtbar. Die tatsächliche Nutzung bleibt kontogebunden; die bestehenden Auth- und Cloud-Gates werden nicht geändert. Ratgeber bleiben eigenständige Anleitungen. Wunschlisten-Weiterleitung, Nachlass-Tresor, Konto, Admin, Alt-Routen und Entwürfe behalten ihre bisherigen Ausschlüsse bzw. Canonical-Weiterleitung. Die explizite Allowlist im Sitemap-Test ersetzt die pauschale Tool-Sperre. Google kann dennoch eine andere kanonische URL wählen; Indexierung ist nicht garantiert. Produktionsnachweis und Search-Console-Neuprüfung erst nach bestandenem CI-Gate und Deployment.


## 2026-12-01 – Responsive Homepage und öffentlicher Asset-Cache (PR #432, Kandidat)

[PR #432](https://github.com/duhrrom11/toolya/pull/432) erweitert die exakte SHA-256-Allowlist um den bestehenden Outfit-Atlas und fünf responsive Home-Bilder. Kein HTML, keine API-Antworten, keine persönlichen oder unversionierten Inhalte in diesem Cache. Die Originalbilder und Social-Media-Vorschauen bleiben unverändert. Browserwahl und Preload werden aus demselben Manifest abgeleitet; historische Replay-Prüfungen bleiben bytegenau erhalten.

Verifizierter Vergleich für Head 44835c7 gegen Produktionsbasis fb9e0f0: [Lighthouse- und Browserjob](https://github.com/duhrrom11/toolya/actions/runs/46666995327/job/142711998754), Lighthouse 12.8.0, Chrome 158, 3 mobile Cold-Läufe pro Variante, identische simulierte Drosselung, Median. Score 75 → 75, LCP 3381 → 3378 ms, FCP 1980 → 1976 ms, CLS 0,3053 → 0,3053, TBT 2 → 2 ms, Speed Index 1980 → 1976 ms, Bytes 1.301.278 → 1.092.620 (−208.658 B / −16,03 %), Requests 43 → 43. Alle 18 Screenshot-Vergleiche bestanden (min. 30,84 dB); CI-Artefakt visuell stichprobenartig geprüft, Ausschnitte unverändert. Sechs explizite öffentliche Asset-Fetches verursachen beim erneuten Abruf keine Serverrequests. Maskottchenvergleich: [64 Zellen-Renderings](https://github.com/duhrrom11/toolya/actions/runs/46666995327/job/142711998516), min. 37,65 dB; frühere Atlas-Einsparung nicht als neuer Releasegewinn zählen.

[Header-Korrektur da57cf6](https://github.com/duhrrom11/toolya/commit/da57cf602cb043f18ed16f667c7bb68f9eab8905): Konto-/Verbindungsstatus mit stabilem Platzbedarf, initiale Markenfont-Regel. [Browsernachweis](https://github.com/duhrrom11/toolya/actions/runs/46675294698/job/142741456694): in allen sechs DE/EN-Browseransichten (320/390/1440) keine erfassten Layoutverschiebungen bis zur Bildabnahme, vorher bei 390 px ca. 0,194/0,195. Ganzseiten-Warm-Test des Runs schlug fehl (Playwright-Interception deaktiviert HTTP-Cache); keine Freigabe aus diesem Test. Folgender Kandidat prüft normale Navigationen mit sofort ablaufendem HTTP-Cache, ohne Request-Interception, nur Loopback-DNS; Auth-Initialisierung unverändert, synchrones Vendor-Paar hinter Hauptinhalt und unmittelbar vor bisherigem Inline-Consumer verschoben. Neue CI muss alle Änderungen verifizieren.

Hosting: DNS der produktiven Domain im [Production-Health-Protokoll](https://github.com/duhrrom11/toolya/actions/runs/46647534138/job/142642654161) direkt auf 185.199.108–111.153 (GitHub Pages). Öffentliches Live-HTML max-age=600; keine verifizierte konfigurierbare Cache-Control-Regel bei Pages. Kein DNS/CDN-Wechsel. SW-Wiederverwendung ist nicht dasselbe wie lange HTTP-Cache-Header.

SEO-Live-Abnahme #429: [10/10 öffentliche Tool-Einstiege](https://github.com/duhrrom11/toolya/actions/runs/46666208993/job/142709125666) HTTP 200, kein Redirect, index/follow, Canonical selbstreferenziell, kein X-Robots-Tag noindex, öffentliche Beschreibung sichtbar, 73 Sitemap-URLs; Nachlass bleibt noindex und nicht in Sitemap. Dashboard-Gastschutz ebenfalls bestanden. Issue geschlossen; tatsächliche Google-Indexierung separat offen.

Die Produktionsabnahme wird erst nach Merge anhand des tatsächlichen veröffentlichten Checkouts geprüft (SHA-256 der beiden Startseiten, SW und Allowlist, Cache-Control, DE/EN 320/390/1440, Warm-Cache, drei mobile Lighthouse-Live-Läufe). Bis zu diesem Nachweis ist #432 ein unveröffentlichter Kandidat.

Wiederholung Head 965184a: [Sprite-Gate bestanden](https://github.com/duhrrom11/toolya/actions/runs/46676832335/job/142752268214) (92→92 Punkte, CLS 0, LCP 3156→3157 ms). [Home-Cache erneut bestätigt](https://github.com/duhrrom11/toolya/actions/runs/46676832335/job/142752268478): Warm 1.551.532→493.928 B (−68,16 %, 26→23 Serverrequests). DE 390 Kartenaufnahme reproduzierbar 23,29 dB trotz identischer gerundeter Kartenabmessungen. Neue Prüfung erfasst unbereinigte Screenshots und exakte relative DOM-/Textgeometrie sowie berechnete Stile, richtet nur den Ursprung der vollständigen Karte auf ganze CSS-Pixel aus (max. 0,5 px pro Achse, keine Änderung der Maße/Schrift/Farben/Inhalte), und behält den 30-dB-Grenzwert. Ursache und Eignung der Messkorrektur müssen im neuen CI-Nachweis bestätigt werden; keine Freigabe auf Grundlage dieser Ankündigung.

Korrektur der Messmethodik: [CI d80b882](https://github.com/duhrrom11/toolya/actions/runs/46680312567/job/142759644962) scheiterte an der relativen Position eines Elements ohne Renderfläche; eine lokale, rein synthetische Chromium-Gegenprobe zeigte zudem, dass nachträgliche Ausrichtung der Karte Glyphenrasterung nicht zuverlässig vereinheitlicht. Dieser Ansatz wird verworfen. Die Folgeprüfung erfasst reale Seiten unverändert (sichtbare Header-Kontrollen, CLS <=0,1 beim Kandidaten, 12 Karten, echte Geometrie, alle berechneten Karten-/Textstile und -positionen, natürliche Screenshots) und nimmt vollständige Karten in frischen Vergleichsdokumenten mit identischem, vor dem ersten Paint normalisiertem vorgelagertem Header auf. Nur Topbar und zugehöriger stabilisierender Header-Style des Kandidaten werden im Vergleichsdokument übernommen; keine Kartenstile/-inhalte, Bilder oder Scripts geändert. Die 30-dB-Schwelle und alle 18 Vergleiche bleiben erhalten. Die realen, unnormalisierten Karten-Scores werden separat ausgewiesen, die tatsächlichen Cold-/Warm-Messungen nutzen unveränderte Release-Snapshots. Neue CI muss alle Behauptungen belegen; kein Merge bei verbleibenden realen Geometrie-/Stil-/Bildregressionen.


### Produktionsveröffentlichung 01.12.2026

[PR #432](https://github.com/duhrrom11/toolya/pull/432) nach zwei vollständigen grünen CI-Läufen gemergt (Head 5313de5, Merge a3f00badec95eb9b65e1b1f4129541b157b96ad9); [Pages erfolgreich](https://github.com/duhrrom11/toolya/actions/runs/46684969014), 16:56 MEZ. [Kandidatenabnahme](https://github.com/duhrrom11/toolya/actions/runs/46682112773/job/142766150449): 18/18 gematchte Bilder >=30 dB, Minimum 30,84; reale relative Karten-/Textgeometrie und berechnete Stile identisch innerhalb 0,125 CSS-px; natürliche DE-390-Aufnahme weiterhin 23,29 dB, bei identischem vorgelagertem Header pixelidentisch. Zweiter [Freigabelauf](https://github.com/duhrrom11/toolya/actions/runs/46683580958/job/142771412183): Score 75→93, LCP 3379→3156 ms, FCP 1998→1282 ms, CLS 0,3053→0, TBT 0→0, Speed Index 1998→1282 ms, Bytes 1.301.278→1.092.876, Requests 43→43; erster Lauf Score 90→93, CLS 0,0091→0, LCP 3379→3152 ms. Baseline-CLS variiert; Kandidat stabil. Warm in beiden Läufen 1.551.532→493.928 B (−68,16 %, 26→23 Serverrequests), ungepackte Antwortkörper im Labortest. LCP-Ziel <=2,5 s noch nicht erreicht, kein Feld-Web-Vitals-Nachweis.

[Production Health Versuch 1](https://github.com/duhrrom11/toolya/actions/runs/46684972330/job/142776331887): tatsächlich ausgelieferte DE/EN-HTMLs, SW und alle 27 Allowlist-Assets (30 URLs) SHA-256-identisch zum Merge; alle HTTP 200, max-age=600; alle sechs DE/EN-Ansichten bei 320/390/1440 px, 12 Karten, korrekter Preload/priority und responsive Auswahl, kein Überlauf, erfasste Layoutverschiebungen max. 0,0000058. Dashboard, Haushaltsbuch und öffentliche Tool-SEO separat bestanden. Warm-Cache-Healthcheck brach wegen falscher Testannahme ab: Erstbesuch kann vor dem ersten kontrollierten Asset-Fetch enden, der SW öffnet Asset-Cache lazy. Folge-PR korrigiert nur die Testlogik: keine künstliche Cache-Erzeugung, nach kontrolliertem Befüllen exakte Version, gewählte Hero/Magazin-Bilder und Atlas samt SHA-256 sowie warm SW-Responses prüfen. Live-Lighthouse noch nicht ausgeführt. Status nicht als vollständig live-abgenommen behandeln, bis korrigierte Prüfung erfolgreich ist.


### Erfolgreiche Live-Abnahme und Folgeprüfung #433

[Korrigierter Live-Healthcheck](https://github.com/duhrrom11/toolya/actions/runs/46685625022/job/142778687655) am 01.12.2026 um 17:00 MEZ: alle 30 URL-Hashes, sechs responsive Ansichten sowie sechs Cache-Phasen bestanden. Echte Cold-Profile enthalten zunächst nur den Offline-Cache; kontrollierte Folgebesuche erzeugen die Asset-Version toolya-public-perf-a3ee21a7ce521ad0. Hero, Magazin und Atlas sind in DE und EN beim kontrollierten Befüllen und Wiederbesuch im validierten Cache und werden über den Service Worker bedient. Drei mobile Live-Lighthouse-Läufe: Median Score 99, LCP 2108 ms, FCP 1206 ms, CLS 0, TBT 0 ms, Speed Index 1206 ms, 1.095.076 B, 43 Requests. Alle drei Zielwerte im produktiven Labortest erreicht; keine Feld-Web-Vitals, externe DNS-Zugriffe blockiert. Die produktive Abnahme von #432 ist abgeschlossen.

[PR #433](https://github.com/duhrrom11/toolya/pull/433) behebt ausschließlich die Live-Testannahme und die CI-Baseline-Auswahl. [Fehlernachweis](https://github.com/duhrrom11/toolya/actions/runs/46685626366/job/142778813985): Der historische Redesign-Replay wurde auf den bereits migrierten PR-Base angewendet. Wenn das responsive Manifest im Base-Archiv existiert, bleibt dieses nun unverändert; die beiden Startseiten, SW und Manifest werden gegen die Git-Originalbytes geprüft. Die ursprüngliche Normalisierung bleibt für historische Baselines ohne Manifest bestehen. Historische Reproduktion, alle Bildschwellen, reale Browser-, Cache-, Auth- und Lighthouse-Prüfungen bleiben unverändert aktiv. Kein Runtime-/Datenbankwechsel. Freigabe erst nach vollständiger neuer CI.

# Wunschlisten-Finder

Der Finder ist im Control Center unter Amazon und direkt unter `/admin-stats-dashboard/wishlist-finder.html` erreichbar. Der Server prüft Anmeldung und die bestehende feste Administratorberechtigung. Suchprofile, Suchläufe, Zuordnungsbelege und Bildkorrekturen bleiben im Adminbereich.

## Suche und Prüfung

- Eigene Begriffe, Pflichtphrasen und Ausschlüsse kommasepariert eingeben. Bis zu fünf Länder sowie mehrere Kategorien oder Anlässe wählen. Listeninhalte werden nur aus lesbaren Listeneinträgen übernommen. Der Suchplan zeigt die Anzahl der Tavily-Abfragen vorab.
- Ein Land gilt als belegt, wenn es auf der Quelle einem Profil zugeordnet werden kann, etwa über die strukturierte Anschrift. Amazon-Marktplatz und Seitensprache werden separat angezeigt. Funde ohne Länderbeleg lassen sich separat prüfen oder ausdrücklich zulassen. Die Filterübersicht zählt den ersten Ausschlussgrund je Liste.
- Bekannte URLs lassen sich ohne Tavily prüfen. Eine quellbezogene Suche kann neben der eingegebenen Seite passende öffentliche Unterseiten wie Support, FAQ und Presse oder verknüpfte offizielle Profile einbeziehen. Kurze Amazon-Links, Wunschlisten-Buttons mit eigener Weiterleitung und Listenlinks im Fließtext werden bis zu einer gültigen Zieladresse geprüft. JavaScript-Inhalte ohne öffentlich lesbaren HTML-Beleg können eine manuelle Prüfung erfordern.
- Amazon-Funde erscheinen für die bestehende manuelle Prüfung. Bei aktivierter Plattformsuche können auch öffentlich auffindbare Throne- oder Giftster-Listen in den privaten Suchergebnissen erscheinen. Deren Listen werden nicht ins öffentliche Toolya-Verzeichnis importiert.
- Bilder stammen aus zur Quelle passenden Profil- und Logoangaben, verlinkten offiziellen Profilen oder Website-Icons. Der Finder zeigt die Herkunft der Bildoptionen, erlaubt Ablehnung, erneute Suche und Auswahl. Nur eine ausdrücklich zur öffentlichen Nutzung freigegebene Bildauswahl wird mit neu erfassten Funden veröffentlicht. Fehlende oder kaputte Bilder erhalten einen visuellen Platzhalter. Manuelle Auswahl und Korrekturen bleiben bei der Nachsuche erhalten.
- Suchprofile lassen sich speichern, ändern oder entfernen. Ein pausierter Lauf wird aus der Übersicht wieder geöffnet und fortgesetzt. Die Ansicht „Seit meiner letzten Suche“ vergleicht wiederholt gefundene Listen im selben Profil oder mit denselben Filtern. Mehrere Listen gruppieren sich nur bei belegter gemeinsamer Profiladresse. Bevorzugte Quellen erhalten in späteren Suchabfragen Vorrang, wenn sie in der Ergebnismenge auftauchen.

## Betrieb und Veröffentlichung

Die Edge Function `wishlist-discovery` benötigt die Migration `20261204150000_wishlist_guided_discovery.sql` nach den bestehenden Finder-Migrationen. Die bisherige Gateway-Konfiguration bleibt bestehen. Der Handler validiert jeden Bearer-Token über Auth und prüft das serververwaltete Admin-Merkmal. Neue Datenbanktabellen sind ausschließlich für `service_role` freigegeben.

Tavily-Zugang über den bestehenden verschlüsselten Schlüssel und maximal 900 Basic-Credits pro UTC-Monat. Online-Suchläufe werden in begrenzten Schritten vom geöffneten Browser weitergeführt. Quellzugriffe beachten robots.txt, öffentliche Adressen, Redirect-Grenzen, begrenzte Antwortgrößen und Zeitlimits. Ein unlesbarer, blockierter oder nicht eindeutig öffentlicher Amazon-Aufruf ist kein Beleg dafür, wem eine Liste gehört. Eine bekannte unzugängliche Liste wird im Lauf als ausgefiltert angezeigt.

Neue Funde werden erst nach ausdrücklicher manueller Bestätigung öffentlich. Vorher Quelle, Namenszuordnung und öffentliche Erreichbarkeit prüfen. Die bestehende öffentliche Verzeichnislogik und der Affiliate-Parameter `duhrrom-21` gelten weiter. CSV und JSON bleiben als Import und Export verfügbar. Pflichtfelder: `name`, `wishlist_url`, `source_url`. Kontakt-E-Mails bleiben in der privaten Prüfliste. Die Freigabe und Rücknahme einer Veröffentlichung erfolgen über den Finder.

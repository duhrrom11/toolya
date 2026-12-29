# Toolya-Startseite „Luftschiff“ (Entwurf, 29.12.2026)

Ersetzt nach Freigabe durch Romi die Cyber-Glass-Startseite (`CYBER-GLASS-HOME.md`, historisch).

- `index.html` und `en/index.html` sind je **eine** Seite. Hell („Bordbuch“) und Dunkel sind nur Stylesheets derselben Adresse
  (`assets/toolya-luftschiff-hell.css`, `-dunkel.css`); gemeinsame Regeln stehen in `assets/toolya-luftschiff.css`.
- Die Farbwelt folgt der bestehenden Einstellung `toolya_ui_appearance_v2` (Einstellungen → Darstellung) und gilt damit auch für die Tools.
- Karussell, Menü, Videos: `assets/toolya-luftschiff.js`, ein Skript für beide Sprachen, liest die Stationen aus dem HTML.
- Unverändert übernommen: Anmeldung, Passwort-Rücksetzung, Datensicherung, Favoriten (`hub_favorites`), Einwilligung, gemeinsame Plattform und Seitenfuß.
- „Kostenlos starten“ führt zur Tool-Auswahl; die Anmeldung erscheint erst beim Öffnen eines Tools.
- Schriften liegen lokal (Barlow, SIL Open Font License, Lizenztexte in `assets/toolya/luftschiff/`). Keine Google-Fonts-Anfragen.
- Maskottchen sind verkleinerte Kopien der Original-Grafiken, nicht neu gezeichnet. `assets/toolya/originals/` bleibt unberührt.
- Regeln: kein Grün, alle zwölf Tools gleichwertig, Name „Amazon Wish List“; „(Wunschliste)“ steht im deutschen Text für die Suche.
- Alte Sprungziele (`#tools`, `#toolsGrid`, `#toolDiscovery`, `#anleitungen`, `#how-it-works`, `#faq-title`) bleiben erhalten.
- Standard für neue Besucher ist Dunkel (Entscheidung Romi, 29.12.2026).
- Ladezeit: Videos starten erst nach dem Laden der Seite und nie im Datensparmodus; Handys laden ein eigenes Hochformat-Titelbild; Nachbarbilder im Karussell folgen nach dem Laden. Ersatzschriften mit gleichen Maßen verhindern Springen.
- Leistungsgrenzen prüft `tests/performance/luftschiff-home-budget.cjs` gegen die PR-Basis; die historischen Nachbau- und Pixelvergleiche in `performance-ci.yml` gelten nur noch für die alte Startseite.

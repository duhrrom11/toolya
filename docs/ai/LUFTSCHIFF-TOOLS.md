# Luftschiff-Gestaltung der Tools (Entwurf, 30.12.2026)

- Eine Datei steuert alle Tools, Dashboard, Anleitungen, Labs und Everywhere: `shared/toolya/cyber-glass.css` (Dateiname und Ebene `cyber` bleiben aus Kompatibilitätsgründen).
- Hell und Dunkel nutzen dieselben Regeln; nur die Farbwerte (`--ls-*`, `--cg-*`) unterscheiden sich. Dunkel: Marine und Messing. Hell: Creme und Messing.
- Schriften liegen lokal (Barlow, Barlow Condensed) und werden über `shared/toolya/luftschiff-fonts.css` eingebunden. Die Nachlass-Seiten sperren Schriftdateien per CSP; sie binden diese Datei bewusst nicht ein und zeigen die Ersatzschrift.
- Jeder Tool-Kopf zeigt das Bullaugen-Bild seiner Station, auf Handys die kleine Fassung. Bei Datensparmodus entfällt es.
- Druckansichten bleiben unverändert (Stylesheet gilt nur für `screen`).
- Kein HTML, keine Funktion und keine Daten der Tools wurden geändert.

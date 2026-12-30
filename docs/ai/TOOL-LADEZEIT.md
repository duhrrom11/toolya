# Ladezeit der Tools (30.12.2026)

- **Einzelfiguren:** `assets/toolya/outfits/00–31.webp`, erzeugt mit `python3 scripts/build-outfit-cells.py` aus dem unveränderten Sammelbild `assets/toolya/outfits.webp`. Reihenfolge: Rolle × 2 + Charakter. Nach einer Änderung am Sammelbild neu erzeugen.
- **Vorladeliste:** `node scripts/tool-preloads.mjs` trägt in die zehn Tool-Seiten ein, welche gemeinsamen Dateien sofort gebraucht werden. Nach geänderten Importen neu ausführen; `tests/platform/tool-loading.test.mjs` meldet veraltete Listen.
- **Diagramme:** Haushaltsbuch und WG laden Chart.js erst nach bestätigter Anmeldung. Fehlt die Datei, bleibt das Tool nutzbar.
- **Übersetzungen:** Tools nutzen `i18next-tool-singleton.mjs` und laden keine Texte von Wunschlisten, Nachlass, Dashboard, Admin oder Marketing.

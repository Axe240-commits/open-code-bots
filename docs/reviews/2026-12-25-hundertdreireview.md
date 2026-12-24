# Review 103 – Nachreview der Team-Routinen

**Stand:** `feat/team-routines` · `af9df5c` auf `9ec9a13` · Arbeitsbaum sauber.
**Tests:** `npm run check` eigenständig bestanden, **889/889 Tests in 47 Dateien**. Host-Smoke laut Hauptagent dreimal grün.

### Merge-Blocker

🔴 **K196 – Zwischenzeitliche Nutzeränderung kann weiterhin zur Wiederherstellung führen**
`src/routines.ts:322–337, 348–360`, `src/index.ts:7322–7327`

`suspend()` entscheidet anhand der ersten Abfrage über die spätere Wiederherstellung. Wird die Automation zwischen dieser Abfrage und der erneuten Prüfung in `vacate()` auf einen fremden Chat umgestellt, löscht `vacate()` sie korrekt nicht. Trotzdem setzt `suspend()` anschließend `pending: true`. Bei zwischenzeitlicher manueller Löschung zählt zudem die als Erfolg behandelte Not-found-Antwort als eigene Entfernung.

**Fix:** `vacate()` die tatsächlich selbst entfernten Automationen zurückmelden lassen. Not-found gesondert behandeln und `pending` ausschließlich anhand dieses Ergebnisses setzen. Regressionstest mit Nutzeränderung zwischen beiden Abfragen ergänzen.

### Folgepunkte

- **H169:** `src/routines.ts:181, 337–341` – `taken` behält erfolgreich gelöschte IDs während der gesamten Plugin-Laufzeit. Eine auf den jeweiligen Entfernungsvorgang begrenzte Menge vermeidet das unbegrenzte Wachstum.

**Erledigt:** K195 und W251. Die Unterscheidung zwischen Team- und Bot-Eigentümerkonflikten einschließlich K100 ist korrekt. Der bisherige K196-Testfall mit Löschfehler und anschließender manueller Löschung ist behoben.

Das ausdrücklich akzeptierte Absturzfenster zwischen Entfernung und Speicherung ist nachvollziehbar.

Keine Dateien geändert.

**Merge-Freigabe für `af9df5c`: Nein. K196 bleibt im beschriebenen Nebenläufigkeitsfall offen.**

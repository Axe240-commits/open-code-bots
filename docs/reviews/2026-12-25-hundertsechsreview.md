# Review 106 – Nachreview der Team-Routinen

**Stand:** `feat/team-routines` · `fe7ea6d` auf `4ed1018` · Arbeitsbaum sauber.
**Tests:** `npm run check` eigenständig bestanden, **897/897 Tests in 47 Dateien**. Host-Smoke laut Hauptagent dreimal grün.

### Merge-Blocker

🔴 **K197 – Pause geht beim normalen Ersetzen nach fehlgeschlagener Nachprüfung verloren**
`src/routines.ts:335–341, 412, 421–426`

Wird die Automation zwischen beiden Abfragen pausiert und erfolgreich gelöscht, anschließend aber die Kontrollabfrage abgelehnt, wirft `vacate()` einen Fehler. Die Auswertung von `taken` entfällt, `pending: true` bleibt gespeichert. Beim nächsten Abgleich wird die Routine wieder aktiv eingerichtet.

**Fix:** Auch im Fehlerpfad von `bringInLine()` die bestätigte Entfernung einer pausierten Automation berücksichtigen. Den Test ab `tests/routines.test.ts:872` mit dem Listenausfall aus Zeile 854 kombinieren und die anschließende Erholung prüfen.

### Folgepunkte

Keine weiteren Findings. Die Korrektur in `suspend()` berücksichtigt das bereits gesetzte `pending` korrekt. Auch das normale Ersetzen funktioniert bei erfolgreicher Nachprüfung.

Keine Dateien geändert.

**Merge-Freigabe für `fe7ea6d`: Nein. K197 bleibt beim beschriebenen Ausfall der Nachprüfung offen.**

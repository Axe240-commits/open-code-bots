# Review 105 – Nachreview der Team-Routinen

**Stand:** `feat/team-routines` · `4ed1018` auf `5e105aa` · Arbeitsbaum sauber.
**Tests:** `npm run check` eigenständig bestanden, **893/893 Tests in 47 Dateien**. Host-Smoke laut Hauptagent dreimal grün.

### Merge-Blocker

🔴 **K197 – Bereits gesetztes `pending` kann eine pausierte Routine reaktivieren**
`src/routines.ts:336, 347–360, 406–415, 568`

Beim Speichern einer geänderten Routine setzt `save()` bereits `pending: true`. Scheitert anschließend die Chatvorbereitung und wird die Automation zwischen beiden Abfragen pausiert, bleibt `taken` korrekt leer. Das bestehende `pending` bleibt jedoch erhalten. Bei der Erholung wird die Routine automatisch aktiv neu angelegt.

**Fix:** Bei bestätigter Entfernung einer pausierten oder nicht gelisteten Automation auch ein bereits gesetztes `pending` berücksichtigen. Den Regressionstest aus `tests/routines.test.ts:872–890` zusätzlich mit einer Routineänderung über `r.put()` durchführen.

### Folgepunkte

Keine weiteren Findings. Beide neuen Regressionstests decken den Fall mit zuvor zurückgesetztem `pending` korrekt ab.

Keine Dateien geändert.

**Merge-Freigabe für `4ed1018`: Nein. K197 bleibt beim gleichzeitigen Speichern einer Routine offen.**

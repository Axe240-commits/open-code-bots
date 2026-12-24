# Review 107 – Nachreview der Team-Routinen

**Stand:** `feat/team-routines` · `d1cd19c` auf `fe7ea6d` · Arbeitsbaum sauber.
**Tests:** `npm run check` eigenständig bestanden, **898/898 Tests in 47 Dateien**. Host-Smoke laut Hauptagent dreimal grün.

### Merge-Blocker

Keine.

**K197 behoben.** `bringInLine()` berücksichtigt die bestätigte Löschung einer pausierten Automation auch bei ausgefallener Nachprüfung. `enabled` und `pending` werden zurückgesetzt, `known` bleibt für die anschließende Bereinigung erhalten.

Der Regressionstest in `tests/routines.test.ts:872–886` deckt den beanstandeten Fehlerablauf und die Erholung ab. Die übrigen Aufrufe von `vacate()` und das Zusammenspiel mit `suspend()` wurden ebenfalls geprüft.

### Folgepunkte

Keine neuen Findings im geprüften Umfang.

Keine Dateien geändert.

**Merge-Freigabe für `d1cd19c`: Ja.**

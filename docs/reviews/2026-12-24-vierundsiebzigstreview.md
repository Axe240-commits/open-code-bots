# Review 74 – Nachprüfung der Limits

**Stand:** `feat/limits` · `9e156b5` · Arbeitsbaum sauber.
**Tests:** `npm run check` eigenständig bestanden, **706/706 Tests in 44 Dateien**. Host-Smoke-Test laut Hauptagent grün.

### Merge-Blocker

Keine.

**W233 behoben:** `src/limits.ts:409–418` berücksichtigt die zeitliche Überlappung beim Wiederverbinden korrekt. Der gemeinsame Zähler bleibt erhalten, wenn der Subagent beim Beginn des Folgelaufs noch aktiv war.

Die Regressionstests in `tests/limits.test.ts:431–455` decken beide Seiten der zeitlichen Grenze ab.

### Folgepunkte

Keine neuen Findings oder Regressionen im geprüften Umfang.

Keine Dateien geändert, keine Git-Diffs ausgeführt.

**Merge-Freigabe für `9e156b5`: Ja.**

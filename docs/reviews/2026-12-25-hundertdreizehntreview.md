# Review 113 – Nachreview zu Review 112

**Stand:** `feat/routine-errors` · `1d78be8` auf `379c85d` · Arbeitsbaum sauber.
**Tests:** `npm run check` eigenständig bestanden, **1010/1010 Tests in 49 Dateien**. Host-Smoke laut Hauptagent dreimal grün.

### Merge-Blocker

Keine.

Die K204-Korrektur ist nachvollziehbar: `refused` speichert neben dem Grund jetzt `wasRunning` aus der von `vacate()` bestätigten Entfernung (`src/routines.ts:480`). `save()` stellt die vorherige Fassung wieder her, wenn die Routine `active` war oder eine laufende Automation entfernt wurde (`src/routines.ts:630–635`). Der neue Test deckt den transienten `target()`-Fehler mit weiterhin vorhandener Automation ab (`tests/routines.test.ts:1204–1216`).

Die W257-Korrektur berücksichtigt mit `run.ended >= at` auch einen bereits laufenden eigenen Lauf, dem ein erneuter Start beitritt (`src/index.ts:7535–7538`); der Regressionstest prüft genau diesen Ablauf (`tests/routines-server.test.ts:685–697`). Die H176-Tests decken den transienten Fehler, `Automation.InvalidError` über `src/index.ts` und `metadata.routine` ab.

### Folgepunkte

- **H177 – Kombinierter Test fehlt:** `tests/routines.test.ts:1204–1216` löst die Ablehnung direkt über `RefusedError` aus; `tests/routines-server.test.ts:699–711` prüft `Automation.InvalidError` nur bei einer Routine mit Status `active`, nicht kombiniert mit einem vorübergehenden `target()`-Fehler und anschließendem Status `error`. Ein durchgehender Server-Test für genau diesen K204-Ablauf wäre sinnvoll.
- **H171/H172:** bleiben wie in `STATUS.md` dokumentiert zurückgestellt.

**Geprüft und nachvollzogen:** `save()`/`bringInLine()`/`refused` einschließlich Wiederherstellung alter Konfigurationen, `routineEntries()` mit `routineId` und `isLast`, sowie die neuen Tests für K204, W257 und H176. Keine Dateien geändert.

**Merge-Freigabe für `1d78be8`: Ja, unter Beachtung von H177 als Testlücke.**

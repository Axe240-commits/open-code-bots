# Dreiundvierzigstreview – Nachreview zu Review 42

**Stand:** 24.12.2026 · `feat/data-versions` · HEAD `f0acb9c` · Arbeitsbaum sauber.

**Quality-Chain:** `npm run check` bestanden – Lint, beide Typechecks und **512/512 Tests in 40 Dateien**.

## 1. Ergebnisse der bisherigen Findings

| Finding | Ergebnis | Prüfung |
|---|---|---|
| K1 – Externe Änderungen während der Migration | **Teilweise behoben** | Der bytegenaue Vergleich erkennt Änderungen während der Sicherung. Ein Zeitfenster vor dem tatsächlichen Ersetzen bleibt offen. |
| K2 – Teamfelder bei unterbrochener Löschung | **Behoben** | Zusatzfelder werden separat journalisiert und bei fehlenden Teams wiederhergestellt. Bestehende Teams behalten ihre aktuellen Zusatzfelder. |
| W1 – Beschädigte Datei neben Altbestand | **Behoben für die geprüften Fehlerfälle** | Syntaxfehler, ungültige IDs, doppelte IDs und vorübergehende Lesefehler verhindern die Migration beider Dateien. |
| W2 – ID-Wiederverwendung | **Behoben** | `freeID()` berücksichtigt vorhandene Datensätze und die weiterhin reservierten IDs geladener Datensätze. |
| W3 – Routinevergleich mit Zusatzfeldern | **Behoben** | `withoutUnknown()` entfernt unbekannte Felder vor dem Vergleich. Die übrigen Prüfungen des Endzustands bleiben erhalten. |
| Hinweis – Regressionstests | **Umgesetzt** | Getrennte Beschädigungsfälle, Lesefehler, externe Änderungen, Teilmigration, Lösch-Recovery, ID-Kollisionen und Routinejournal sind abgedeckt. |
| Hinweis – `STATUS.md` | **Umgesetzt** | Teststatistik und Goal-Status stimmen mit dem Arbeitsstand überein. |
| Hinweis – Delegationsverbrauch | **Umgesetzt** | `docs/OPENCODE-API.md:54` berücksichtigt die mögliche Doppelzählung ausdrücklich. |

## 2. Verbleibende und neue Befunde

### Kritisch – K1 bleibt während des temporären Schreibens offen

**`src/index.ts:5503–5511, 4667–4672`**

Der erneute Inhaltsvergleich erfolgt vor dem Aufruf von `writeFileAtomic()`. Dort folgen noch asynchrone Dateisystemoperationen.

**Konkreter Ablauf:**

1. Der Vergleich in Zeile 5505 bestätigt das unveränderte Original.
2. `writeFileAtomic()` beginnt, die temporäre Datei zu schreiben.
3. Während dieses Schreibens ersetzt ein externer Editor `agents.json` durch einen neueren Bestand.
4. `fs.rename()` ersetzt diesen Bestand ungeprüft.
5. Die vorhandene Sicherung enthält nur den ursprünglichen Stand.

Der neue Test in `tests/data-format.test.ts:136–148` simuliert die Änderung bereits während der Sicherung. Dieses spätere Zeitfenster erfasst er nicht.

**Fix:** Temporäre Datei vollständig schreiben, anschließend unmittelbar vor `rename()` den Originalinhalt erneut vergleichen und bei Abweichung abbrechen. Die verbleibende Grenze gegenüber unkoordinierten externen Schreibern in `docs/DATA-FORMAT.md:18` präzisieren. Regressionstest mit Änderung während des temporären Schreibens ergänzen.

### Warnung – Unbekannte Felder eines erstmalig wiederhergestellten Agenten gehen verloren

**`src/index.ts:4922–4924, 7057–7092, 4716`**

Die W3-Korrektur behandelt den Vergleich eines bereits vorhandenen Agenten. Der separate Wiederherstellungspfad für einen bislang nicht persistierten Agenten übernimmt dessen Zusatzfelder weiterhin nicht.

**Konkreter Ablauf:**

1. Ein kompatibler neuerer Plugin-Stand schreibt ein Routinejournal mit `createdRecord.futureField`.
2. Der Prozess bricht vor dem ersten erfolgreichen Speichern des Agenten ab.
3. Beim Neustart findet die Recovery die zugehörige aktive Automation.
4. `hydrateStoredRecord(journal.createdRecord)` übernimmt ausschließlich die bekannten Felder.
5. `persistRecovered()` speichert den Agenten ohne `futureField` und schließt das Journal ab.

Damit verschwindet die letzte vorhandene Kopie des Zusatzfeldes. Der Wiederherstellungspfad selbst ist bereits durch `tests/server.test.ts:1837–1925` belegt; Zusatzfelder werden dort bisher nicht geprüft.

**Fix:** Bei der Wiederherstellung eines fehlenden Agenten dessen unbekannte Felder aus `createdRecord` übernehmen, weiterhin unter Ausschluss von `memory`. Den bestehenden Recovery-Test entsprechend erweitern.

### Warnung – Die Vorprüfung einer Lösch-Recovery verändert bereits den Feldspeicher

**`src/index.ts:4076–4079, 4446–4465, 4482–4490`**

`buildRestoredTeams()` schreibt unmittelbar in `unknownTeamFields`, obwohl die Funktion zunächst nur zur Konfliktprüfung aufgerufen wird.

**Konkreter Ablauf:**

1. Ein offenes Löschjournal enthält ein fehlendes Team A mit Zusatzfeldern und ein weiteres Team B.
2. Die Vorprüfung trägt die Zusatzfelder von A in die Map ein.
3. Bei B wird ein Snapshot-Konflikt festgestellt. Die Wiederherstellung wird verworfen.
4. Die bereits eingetragenen Zusatzfelder bleiben zunächst erhalten.
5. Ein weiteres Journal, das A ohne eigene Zusatzfelder wiederherstellt, kann dadurch die Werte des verworfenen Journals übernehmen.

Auch beim Fehlschlagen von `persistTeams()` wird ausschließlich `teams` zurückgesetzt.

**Fix:** Die vorgeschlagenen Zusatzfelder gemeinsam mit `nextTeams` zurückgeben und erst beim tatsächlichen Übernehmen der Wiederherstellung anwenden. Bei einem Schreibfehler beide Zustände zurücksetzen.

## 3. Test- und Dokumentationsbewertung

Die neun zusätzlichen Testfälle verbessern die Absicherung deutlich. Insbesondere der simulierte Neustart zwischen den beiden Persistierungen der Agentenlöschung prüft den ursprünglichen K2-Ablauf überzeugend.

Die angegebenen Einzelrücknahmen der Korrekturen habe ich wegen des reinen Leseauftrags nicht selbst wiederholt. Die vollständige Quality-Chain habe ich eigenständig ausgeführt.

`STATUS.md:265` sollte nach dem Nachreview den verbleibenden K1-Befund berücksichtigen. Die API-Notiz und die aktualisierte Teststatistik sind stimmig.

## 4. Merge-Urteil

**Keine Merge-Freigabe für `f0acb9c`.**

Der ursprüngliche K1-Test ist erfüllt, der mögliche Verlust einer externen Änderung besteht während des temporären Schreibens jedoch weiterhin. Hinzu kommen zwei Lücken beim Erhalt unbekannter Felder in der Journal-Recovery.

Nach Korrektur dieser drei Punkte und entsprechenden Regressionstests empfehle ich ein gezieltes Nachreview.

Das Review erfolgte ausschließlich lesend anhand der Dateien, ohne Git-Diffs, Änderungen oder Commits.

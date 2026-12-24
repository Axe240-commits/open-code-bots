# Review 83 – Nachprüfung der Laufauslöser

**Stand:** `feat/subagent-permissions` · `bfad878` · Arbeitsbaum sauber.
**Tests:** `npm run check` eigenständig bestanden, **743/743 Tests in 45 Dateien**. Host-Smoke-Test laut Hauptagent zweimal grün.

### Merge-Blocker

Keine.

**W237 behoben:** `runHistory.unsure()` korrigiert den gespeicherten Zeitpunkt und markiert die Erwartung als unsicher. Der nächste Lauf verbraucht sie mit `trigger: null`. Der anschließende Chatlauf wird korrekt zugeordnet.

### Folgepunkte

**H149 – Regressionstest zum Folgelauf verschärfen**
`tests/run-history.test.ts:559–562` · `src/run-history.ts:8`

Der Folgelauf beginnt außerhalb des zehnsekündigen Erwartungsfensters. Eine versehentlich erhaltene alte Erwartung wäre dann bereits abgelaufen. Den Folgelauf beispielsweise eine Sekunde nach dem ursprünglichen Knopfdruck beginnen lassen, damit der Test auch eine irrtümliche Übernahme erkennt.

Keine Dateien geändert, keine Git-Diffs ausgeführt.

**Merge-Freigabe für `bfad878`: Ja.**

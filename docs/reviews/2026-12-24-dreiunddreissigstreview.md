# Dreiunddreißigstreview – OpenCode Bots

**Datum:** 24.12.2026 · **Stand:** `main`, 0 Commits, 121 gestagte Dateien

**Ergebnis: Drei kritische Findings verhindern die Bootstrap-Freigabe.**

## 🔴 Kritisch

### K156 – Doppelanlage bei Absturz vor Speicherung der neuen Automations-ID

**Datei:** `src/index.ts:6301–6307, 6413–6436, 6649–6682, 6897–6901, 9197–9206`

**Ablauf:** A wird gelöscht, B erfolgreich angelegt. Der Prozess stürzt vor dem Journal-Write mit der B-ID ab. Marker und Baseline sind bereits gespeichert. Bleibt B beim Neustart vorübergehend unsichtbar, kann die Recovery die alte Routine als C neu anlegen. B und C laufen anschließend parallel. Bei einem neuen Agenten kann stattdessen das Journal mit der einzigen Zuordnung zu B entfernt werden.

**Fix:** Auch einen journalisierten Create-Versuch mit Marker und noch fehlender ID als ungeklärt behandeln. Ohne bestätigten Ausgang weder erneut anlegen noch das Journal abschließen.

`tests/review33.test.ts:292–343` prüft ausschließlich den späteren Absturzzeitpunkt mit bereits gespeicherter B-ID.

### K157 – Unsichtbare ursprüngliche Automation wird ohne bestätigte Löschung ersetzt

**Datei:** `src/index.ts:7234–7265, 8976–8989, 9095–9114, 9133–9163, 10662–10680, 10696–10728`

**Ablauf:** A existiert, fehlt aber vorübergehend bereits bei der ersten Abfrage und der unmittelbaren Verifikation. `oldAutomationInitiallyActive` bleibt `false`. Der Delete-Aufruf entfällt. Bleibt A auch während der Ersatzanlage unsichtbar, wird B erfolgreich gespeichert. A läuft weiterhin. Bei Deaktivierung kann A ihre Zuordnung verlieren.

Dasselbe Risiko besteht nach einem fehlgeschlagenen Delete mit anschließend unvollständiger Host-Liste.

**Fix:** Bei vorhandener bisheriger ID und ungeklärter Abwesenheit die Änderung sperren, bis die Entfernung belastbar bestätigt ist. Save und `newChat` mit durchgehend ausgeblendeter, tatsächlich vorhandener A testen.

### K158 – Absturz nach Löschung bei archivierter Ausgangssession verhindert Wiederherstellung

**Datei:** `src/index.ts:816–824, 6112–6136, 6156–6160, 6689–6700, 8617, 9767–9771, 10475, 10679`

**Ablauf:** Die bisherige Session ist archiviert. `newChat` erzeugt eine neue Session mit dauerhaftem Erstellungsmarker und löscht A. Absturz unmittelbar danach. Beim Neustart benötigt die Wiederherstellung eine Ersatzsession. Der noch offene Erstellungsmarker blockiert diese. Die Recovery schreibt `incompleteConfig: true`, bevor die Session-Marker abgeglichen werden. Auch spätere Neustarts überspringen die Wiederherstellung. A ist gelöscht, eine Ersatzautomation existiert nicht.

**Fix:** Den zugehörigen Session-Erstellungsfall vor der Wiederherstellung abgleichen oder die Rollback-Phase für einen erneuten Versuch erhalten. Regressionstest mit archivierter Ausgangssession und zwei Neustarts ergänzen.

## 🟠 Warnungen

- **W178 – Grep-Freigabe wird vorausgesetzt:** `src/index.ts:10373–10378, 10396–10402`. Der Permission-Hook prüft optionale Metadaten, der Ergebnisfilter überspringt dagegen anhand der tatsächlichen Eingabe jede explizite Secret-Auswahl. Bei fehlenden oder abweichenden Metadaten könnte der Filter ohne vorherige Freigabe entfallen. Am echten Host ist dieser Sonderfall nicht nachgewiesen. **Fix:** Die Freigabe an den konkreten Tool-Aufruf binden oder ohne Nachweis filtern.
- **W179 – W177 prüft den tatsächlichen Arbeitsordner nicht:** `src/index.ts:6288–6299, 9059–9074`. Nach erfolgreichem Session-Verschieben und anschließendem Absturz kann das Guard-Journal geschlossen werden, obwohl Host und gespeicherter Arbeitsordner auseinanderlaufen. **Fix:** Host-Verzeichnis vor Abschluss prüfen und gegebenenfalls zurücksetzen.
- **W180 – W175 behandelt Prüfungsfehler als Abwesenheit:** `src/index.ts:1970–1977`. Ein zusätzlicher `lstat`-Fehler wird zu `false`. **Fix:** Unbekannten Zustand weiterwerfen.

## 🟡 Hinweise

- `scripts/host-smoke.mjs:178`: `/inzwischen geändert|HTTP/` akzeptiert auch sachfremde HTTP-Fehler als erfolgreichen Konflikttest. Erwarteten Fehler gezielt prüfen.
- `src/index.ts:5104–5106`: W176 ist implementiert. Ein isolierter Migrationstest für die beiden neuen Guard-Felder fehlt.

## Bestätigte Korrekturen und Prüfungen

K150, die getesteten K153-/K154-Abläufe, K155 bei bereits gespeicherter ID, W172 hinsichtlich Tiefe und Zyklen sowie die Erkennung von `Automation.NotFoundError` sind nachvollziehbar umgesetzt. Die angepassten Erwartungen in Review 23 und 32 passen zur neuen Guard-Semantik.

| Prüfung | Ergebnis |
|---|---|
| `npm run check` | ✅ 434/434 Tests, 36 Dateien |
| `npm run check:whitespace` | ✅ 121 Dateien |
| Ungestagte Änderungen | Keine |
| Host-Smoke-Test | ✅ 10/10 laut Auftraggeber |
| Git-Whitespace, Audit, Gitleaks | ✅ Laut Auftraggeber |
| Desktop-Klicktest | Offen |

Die neuen kritischen Abläufe wurden statisch nachvollzogen. Ich habe keine Dateien verändert.

**Bootstrap-Commit freigegeben: Nein**

# Review 81 – Nachprüfung der Subagentenrechte und Laufauslöser

**Stand:** `feat/subagent-permissions` · `88c6079` · Arbeitsbaum sauber.
**Tests:** `npm run check` eigenständig bestanden, **741/741 Tests in 45 Dateien**. Host-Smoke-Test laut Hauptagent sechsmal grün.

### Merge-Blocker

**🟠 W235 – Zeitvergleich garantiert weiterhin keinen späteren Laufbeginn**
`src/index.ts:7366–7371` · `src/run-history.ts:520–523`

`pressed` wird vor `runHistory.expect()` erfasst. Wechselt die Millisekunde zwischen beiden Aufrufen, speichert die Historie bereits den späteren Zeitpunkt. Die Warteschleife kann sofort enden und der Lauf erneut in derselben Millisekunde wie der gespeicherte Zeitpunkt beginnen.

**Fix:** Den tatsächlich von `expect()` gespeicherten Zeitpunkt zurückgeben und als Vergleichswert verwenden.

**🟠 W236 – Zurückgestellte Systemuhr kann die gemeinsame Warteschlange blockieren**
`src/index.ts:4663–4669, 7370`

Die Warteschleife besitzt keine unabhängige Zeitgrenze. Springt die Systemuhr zurück, bleiben auch nachfolgende `withLock()`-Aufrufe einschließlich Stop-Befehlen blockiert.

**Fix:** Wartezeit begrenzen und bei ausbleibendem Fortschritt der Systemuhr kontrolliert abbrechen. Regressionstest ergänzen.

### Bestätigte Korrekturen

- **K179:** Beide Fälle aus Review 80 sind behoben. Der hängende Erstabruf wird gemeinsam verwendet; Fehler und Zeitüberschreitungen beim Kontrollabruf führen zur Nachfrage beziehungsweise Filterung.
- Die vier neuen Regressionstests decken die beschriebenen Abläufe ab.

### Folgepunkte

**H148 – Regressionstest zum Laufauslöser erweitern**
`tests/run-history.test.ts:514–526`

Der Test prüft den Versandzeitpunkt, jedoch nicht den tatsächlich gespeicherten Auslöser. Zudem wird `Date.now` erst nach Initialisierung der Historie simuliert, die ihre Zeitfunktion bereits gespeichert hat (`src/run-history.ts:153`). Den vollständigen Ablauf einschließlich `trigger: "manual"` prüfen.

Keine Dateien geändert, keine Git-Diffs ausgeführt.

**Merge-Freigabe für `88c6079`: Nein. K179 ist geschlossen; W235 und W236 bleiben offen.**

# Review 84 – Fehlerzustände der Zentrale

**Stand:** `feat/error-states` · `d1efee2` · Arbeitsbaum sauber.
**Tests:** `npm run check` eigenständig bestanden, **749/749 Tests in 45 Dateien**. Host-Smoke-Test laut Hauptagent dreimal grün.

### Merge-Blocker

**🟠 W238 – Stream-Unterbrechungen können vollständig unsichtbar bleiben**
`src/run-history.ts:668–678` · `gui/init.ts:1445–1452, 2688–2694`

`createStreamState()` meldet eine Änderung ausschließlich bei Wiederherstellung. Die GUI fragt regulär alle 30 Sekunden ab und reagiert nicht auf das serverseitige `changed`-Ereignis. Eine beispielsweise 20 Sekunden dauernde Unterbrechung kann dadurch unbemerkt bleiben.

**Fix:** Beim Überschreiten der Zehnsekundengrenze und bei Wiederherstellung eine GUI-Aktualisierung auslösen. Automatischen Ablauf ohne manuelles Aktualisieren testen.

**🟠 W239 – Beendeter Lauf kann nach Wiederverbindung dauerhaft als aktiv erscheinen**
`src/run-history.ts:435–445, 624–638` · `src/index.ts:7383–7394, 12707–12714`

Endet ein Lauf während der Unterbrechung und scheitert sein Sessionabruf beim Wiederverbinden, bleibt er als laufend gespeichert. Antwortet der Host später wieder, prüft `unreachableChats()` lediglich die Existenz. Die Warnung verschwindet, obwohl der Host bereits das Laufende kennt.

**Fix:** Wieder erreichbare Sessions mit der Historie abgleichen. Regressionstest für verpasstes Ende, fehlgeschlagenen Abgleich und anschließende Erholung ergänzen.

### Folgepunkte

**H150 – Hängende Sessionabrufe gesondert testen**
`tests/run-history.test.ts:323–332`

Der neue RPC-Test prüft eine gelöschte Session. Die Zweistundengrenze von **zwei Sekunden** bei dauerhaft ausbleibender Antwort sowie parallele erreichbare Sessions sollten ebenfalls getestet werden.

**H151 – Gleichzeitige Erreichbarkeitsprüfungen begrenzen**
`src/index.ts:7383–7394`

Jeder `listRuns`-Aufruf startet sämtliche Sessionabrufe erneut. `Promise.race()` beendet nur das Warten. Gleichzeitige Anfragen für dieselbe Session möglichst zusammenfassen.

### Bestätigte Änderungen

- Fehlender Verbrauch und nicht gemeldeter Preis werden verständlich unterschieden.
- Keine zusätzlichen Benachrichtigungen für die neuen Fehlerzustände.
- Überholter Subagentenhinweis entfernt.
- Die großzügigeren Zeitgrenzen betreffen zwei Belastungstests; deren fachliche Assertions bleiben erhalten.

Keine Dateien geändert, keine Git-Diffs ausgeführt.

**Merge-Freigabe für `d1efee2`: Nein. W238 und W239 vor dem Merge schließen.**

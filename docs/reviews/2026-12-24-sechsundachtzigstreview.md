# Review 86 – Nachprüfung der Fehlerzustände

**Stand:** `feat/error-states` · `8a4176a` · Arbeitsbaum sauber.
**Tests:** `npm run check` eigenständig bestanden, **756/756 Tests in 45 Dateien**. Zufallstest und Host-Smoke-Tests laut Hauptagent grün.

### Merge-Blocker

**🟠 W241 – Dauerhaft hängende Host-Abfragen hinterlassen Speicherlecks**
`src/run-history.ts:230–243, 536–541`

Beim Timeout wird das äußere Promise abgelehnt. `unanswered.delete(giveUp)` läuft jedoch erst, wenn die ursprüngliche Host-Abfrage endet. Bei dauerhaft ausbleibenden Antworten wächst das Set mit jedem Wiederholungsversuch unbegrenzt.

**Fix:** Timer und Set-Eintrag beim Abschluss des äußeren Promise bereinigen. Wiederholte dauerhafte Hänger testen.

**🟠 W242 – Neuer Timeout kann laufende Agenten und Teams unsichtbar machen**
`src/run-history.ts:346–355, 460–464, 664–669`

Dauert der Sessionabruf eines regulären Startereignisses länger als fünf Sekunden, verwirft `onStarted()` den Start mangels bestätigter Zuordnung. Nur `syncSession()` trägt ausgebliebene Antworten in `unread` ein. Bei stabiler Stream-Verbindung erfolgt deshalb kein automatischer Nachholversuch.

**Fix:** Auch bei ausgebliebener Antwort auf ein Startereignis einen erneuten Abgleich einplanen. Die Eigentumsprüfung beibehalten. Erholung ohne Wiederverbindung testen.

### Bestätigte Korrekturen

- **W239:** Parallele Sessionabfragen, begrenzte Wartezeit und Wiederholung beim Abgleich funktionieren.
- **W240:** `closing` verhindert neue Wiederholungstimer.
- **H152:** Änderungen von `unread` lösen in beiden Richtungen eine Aktualisierung aus.
- `PLAN.md` kennzeichnet die zurückgestellten Ideen eindeutig.

### Folgepunkt

**H153 – Parallelität ausdrücklich absichern**
`tests/run-history.test.ts:365–381`

Der Test prüft die Ergebnisse erst nach abgeschlossenem Abgleich. Zusätzlich mit zwei hängenden Sessions prüfen, dass sich deren Wartezeiten nicht addieren.

Keine Dateien geändert, keine Git-Diffs ausgeführt.

**Merge-Freigabe für `8a4176a`: Nein. W241 und W242 vor dem Merge schließen.**

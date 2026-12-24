# Review 80 – Nachprüfung der Subagentenrechte

**Stand:** `feat/subagent-permissions` · `181d752` · Arbeitsbaum sauber.
**Tests:** `npm run check` eigenständig bestanden, **736/736 Tests in 45 Dateien**. Host-Smoke-Test laut Hauptagent zweimal grün.

### Merge-Blocker

**🔴 K179 – Hängender Erstabruf hinterlässt zunächst keine gespeicherte Zuordnung**
`src/subagent-permissions.ts:73–84, 91–105`

Ohne Start-Event wird `known` erst nach Abschluss des ersten `read()` befüllt. Bleibt dieser hängen, liefert die erste Prüfung nach Ablauf der Zeitgrenze `ask`. Eine zweite Prüfung kann inzwischen den gewechselten, großzügigeren Bot erfolgreich speichern und `allow` erhalten.

Der neue Test gibt den ersten Abruf vor der zweiten Prüfung frei (`tests/subagent-permissions.test.ts:244–247`).

**Fix:** Ungeklärte Zuordnung bereits beim ersten Abruf beziehungsweise spätestens beim Timeout hinterlegen. Zweite Prüfung bei weiterhin hängendem Erstabruf testen.

**🔴 K179 – Fehlgeschlagener Kontrollabruf kann veraltete Rechte übernehmen**
`src/subagent-permissions.ts:82, 91–96`

Bei einem Lesefehler liefert `search()` eine vorhandene Zuordnung unverändert zurück. Wurde ein Laufwechsel während einer Stream-Unterbrechung verpasst, kann dadurch das `allow` des vorherigen Bots gelten, obwohl der aktuelle Lauf einem strengeren Bot gehört.

**Fix:** Bei fehlgeschlagener Laufprüfung konservativ `ask` beziehungsweise gefilterte Suchergebnisse verwenden. Regressionstest mit vorhandenem Cache und verpasstem Laufwechsel ergänzen.

### Bestätigte Korrektur

Die Zeitmessung beginnt jetzt vor dem ersten Abruf. Verspätete Antworten und Fehler ohne vorhandene Zuordnung werden nach Abschluss des Abrufs wie vorgesehen behandelt.

### Folgepunkte

Keine zusätzlichen Hinweise im geprüften Umfang.

Keine Dateien geändert, keine Git-Diffs ausgeführt.

**Merge-Freigabe für `181d752`: Nein. Beide verbleibenden Fälle aus K179 schließen.**

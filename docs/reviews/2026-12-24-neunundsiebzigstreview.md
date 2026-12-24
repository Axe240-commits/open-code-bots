# Review 79 – Nachprüfung der Subagentenrechte

**Stand:** `feat/subagent-permissions` · `5463ecd` · Arbeitsbaum sauber.
**Tests:** `npm run check` eigenständig bestanden, **734/734 Tests in 45 Dateien**. Host-Smoke-Test laut Hauptagent zweimal grün.

### Merge-Blocker

**🔴 K179 – Zeitgrenze bei der ersten Prüfung ohne Start-Event beginnt zu spät**
`src/subagent-permissions.ts:72–79, 116–125`

`starters()` liest zunächst die Session und setzt erst danach mit `Date.now()` den Beginn der eigentlichen Suche.

Hängt dieser erste Abruf länger als fünf Sekunden, erhält der Aufrufer zwar `ask`. Die verspätete Antwort startet anschließend trotzdem eine Suche mit neuer Zeitgrenze. Ein inzwischen gewechselter, großzügigerer Bot kann dadurch dauerhaft übernommen werden.

Das betrifft insbesondere den beschriebenen Wiederverbindungsfall „Prüfung zuerst“. Der neue Timeout-Test beginnt dagegen ausdrücklich mit `began()`.

**Fix:** Den Zeitpunkt vor dem ersten `read()` erfassen und bis zur Bestätigung des Elternchats durchreichen. Regressionstest ohne vorheriges Start-Event ergänzen.

### Bestätigte Korrekturen

- Die drei getesteten Wiederverbindungsreihenfolgen erkennen den neuen Lauf anhand von `time.busy`.
- Bei empfangenem Start-Event führt ein verspäteter erster Abruf zuverlässig zu `ask`.
- Die grundsätzliche Einschränkung fehlender Starterinformationen ist in `docs/OPENCODE-API.md:99` dokumentiert.

### Folgepunkte

Keine zusätzlichen Hinweise im geprüften Umfang.

Keine Dateien geändert, keine Git-Diffs ausgeführt.

**Merge-Freigabe für `5463ecd`: Nein. Den verbleibenden Timeout-Fall aus K179 schließen.**

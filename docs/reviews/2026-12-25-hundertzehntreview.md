# Review 110 – Nachreview der Datei-Trigger

**Stand:** `feat/triggers` · `1dcb740` auf `e31c39d` · Arbeitsbaum sauber.
**Tests:** `npm run check` eigenständig bestanden, **954/954 Tests in 48 Dateien**. Host-Smoke laut Hauptagent dreimal grün.

### Merge-Blocker

Keine.

Die K200-Korrektur deckt Team-Chats und Teilaufgaben über denselben Filter wie `list()` ab. `owners` merkt sich den Besitzer beim Eintreffen des Ereignisses, sodass eine vor der Erfassung entfernte Teilaufgabe weiterhin dem Mitglied und dem Team zugerechnet wird. Der neue Test in `tests/run-history.test.ts:1548–1578` prüft die blockierte Warteschlange für Lead, Mitglied, Team und einen fremden Bot.

### Folgepunkte

🟠 **W255 – Zwischengespeicherter Besitzer überstimmt einen inzwischen gewechselten Lead**
`src/run-history.ts:702–706`, `src/index.ts:7236–7241, 7316–7324`

Ein Team-Lauf startet mit Lead A; `handle()` legt `owners.get("ses-team") = { agentId: A, teamId: T }` an (`run-history.ts:683`). Wird während des laufenden Laufs der Lead auf B umgestellt, liefert `runSources.owner("ses-team")` bereits B, aber `isActive()` bevorzugt weiterhin den gespeicherten Eintrag A (`owners.get(...) ?? options.owner(...)`). Für die eigene Datei-Routine von B liefert `list({ agentId: B })` den laufenden Team-Lauf nicht und `isActive({ agentId: B })` ist wegen des alten Besitzers `false`; Dateiänderungen des Team-Laufs können dadurch Bs eigene Routine auslösen, obwohl der Team-Lauf noch aktiv ist. Zusätzlich bleibt A für dieselbe Session fälschlich als beschäftigt markiert. **Fix:** Den aktuellen Besitzer zuerst fragen und den gespeicherten nur als Rückfall verwenden (`options.owner(sessionID) ?? owners.get(sessionID)`) oder `owners` bei Lead-Änderung aktualisieren; Test mit Lead-Wechsel während eines blockierten Team-Laufs ergänzen.

🟠 **H174 – Integrationstest für den tatsächlichen Datei-Trigger fehlt weiterhin**
`tests/run-history.test.ts:1548–1578`, `tests/routines-server.test.ts:576–653`

Der neue K200-Test prüft `history.isActive()` direkt mit einer handgebauten `owner()`-Funktion. Der Weg über `src/index.ts:7316–7324` (`runs()`), `createFileTriggers()` und eine reale Dateiänderung wird für Team, Lead und Mitglied nicht getestet; damit bleibt die in K200 gemeldete Integration nur mittelbar abgesichert. Zusätzlich sollte der Lead-Wechsel-Fall aus W255 als Regressionstest aufgenommen werden.

**Bekannt offen:** H171 und H172 bleiben wie in `STATUS.md` dokumentiert zurückgestellt.

Keine Dateien geändert.

**Merge-Freigabe für `1dcb740`: Ja, unter Beachtung von W255 und H174 als Folgepunkten.**

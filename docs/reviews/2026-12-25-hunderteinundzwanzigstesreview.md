# Review 121 – Verbinden und Trennen von Diensten

**Stand:** `feat/connect` · `32eb1f1` auf `e6e11fb` · Arbeitsbaum sauber.
**Tests:** `npm run check` im Ordner `.worktrees/routinen` eigenständig bestanden, **1085/1085 Tests in 52 Dateien**. Host-Smoke laut Hauptagent dreimal grün.

### Merge-Blocker

Keine.

### Folgepunkte

🟠 **W272 – Befehls-Anmeldung zeigt den Browser-Hinweis**
`gui/init.ts:2340–2352`, `src/gui/connect.ts:116–137`

Die Antwort von `POST …/connect/command` enthält laut OpenCode-Schema nur `attemptID` und `time`, kein `instructions` und keine `url`. `connectWith()` setzt deshalb `instructions: ""` und `url: null` und legt einen Versuch mit `kind: "command"` an. `renderAttempt()` fällt bei leerem `instructions` für jeden Versuch auf `t("Please finish signing in in your browser.")` zurück. Beim Verbinden per Befehl steht damit mindestens bis zur ersten Statusabfrage nach 2 s (bei stillen Befehlen während der gesamten Laufzeit) „Bitte schließe die Anmeldung im Browser ab.“ auf der Karte, obwohl ein Befehl läuft. **Fix:** In `renderAttempt()` nach `attempt.kind` unterscheiden und für `command` einen eigenen Hinweistext verwenden (neue Locale-Schlüssel); erst wenn die Statusabfrage `message` liefert, diesen anzeigen. Test ergänzen, der für einen Befehlsversuch den Browser-Hinweis ausschließt.

🟠 **W273 – Fehlertexte aus Verbindungsaufrufen werden nicht saniert**
`src/gui/connect.ts:41–47`, `src/integrations.ts:22–32`

`call()` entfernt bei Fehlern nur das ausdrücklich übergebene Geheimnis (Schlüssel oder Code). Alle übrigen Host-Fehlermeldungen aus OAuth-Start, Statusabfrage, MCP-An-/Ausschalten und Trennen werden unverändert an `withBusy()` → `setError()` übergeben und erscheinen in Toast und Banner. Die Sanitärfunktion `withoutSecrets()`, die in `src/integrations.ts` genau für URL-Token, Header und ähnliche Zugangsdaten in Host-Fehlern verwendet wird, ist hier nicht im Einsatz. Wiederholt OpenCode in einer Fehlerantwort etwa eine URL mit Token oder einen Authorization-Header, steht das im Klartext in der Oberfläche. **Fix:** Die Sanitärfunktion für Fehlermeldungen wiederverwenden (gemeinsames Modul oder exportieren) und nach dem Ersetzen des expliziten Geheimnisses auf die Meldung anwenden; Test mit einem Host-Fehler, der eine URL mit Token enthält.

**H185 – Fehlende bzw. zu schwache Tests**
`tests/connect.test.ts:1–154`, `tests/gui-plugin.test.ts:2532–2567`

- Für `switchServer()` gibt es keinen Unit-Test (Pfadkodierung, Erfolgsmeldungen „Connecting …“/„Switched off“, Fehlerfall); nur Host-Smoke und der GUI-Test prüfen den Aufruf.
- Der `external`-Zweig (`POST …/connect/external`) ist weder in `tests/connect.test.ts` noch im Host-Smoke-Schritt abgedeckt.
- Im GUI-Test liefert die Attrappe in `request()` für `DELETE /api/credential/…` und `POST /api/experimental/mcp/…` `undefined`. Dadurch wirft `call()` bei `answer.ok` einen `TypeError`, den `withBusy()` in einen Fehler-Toast/Banner verwandelt; der Test besteht trotzdem, weil er nur die gesendeten Aufrufe prüft. Erfolgsrückmeldung und Neuladen sind nicht verifiziert. Außerdem wird `options.directory` in `requestCalls` nicht geprüft, sodass die Ordnerbindung in der Oberfläche ungetestet bleibt.
- Ein Test für W272 (Befehlsversuch ohne Browser-Hinweis) fehlt.

**H186 – Zeitgrenze für `RequestAsync` im Connector**
`gui/init.ts:470`, `src/gui/connect.ts:67–91`

Die GUI-Vertragsschnittstelle `ServerRequestOptions` unterstützt `timeout` (1–300 s), der Wrapper nutzt sie aber nicht. Antwortet ein einzelner Status-GET nie, bleibt `follow()` dauerhaft im `await call(...)` hängen und prüft weder Ablauf noch Status; hängt das DELETE beim Ablösen eines alten Versuchs, bleibt `withBusy()` gesperrt. Mit normalen Antworten, Fehlern, 404, Ablaufzeit und leerer Liste endet der Versuch nachvollziehbar. **Fix:** `timeout` für den Wrapper setzen oder die Aufrufe im Connector zeitlich begrenzen; Test mit nie antwortendem Status-Aufruf.

### Geprüft

- Schlüssel und Code laufen ausschließlich über `options.request` (`Server.RequestAsync`) direkt an OpenCode; die Prompt-Dialoge setzen `secret: true`. `Attempt` und Fehlerpfad speichern keinen Schlüssel und keinen Code; die exakte Ersetzung im Fehlertext ist getestet. Der Host-Smoke-Schritt prüft zusätzlich, dass „ATTRAPPE“ nicht in den Plugin-Daten landet.
- `accountsOf()` gibt nur Credential-ID (bei `env` `null`), Label, Art und saniertes Problem weiter; das Zugangsdatum selbst nicht. Trennen nutzt die ID des angezeigten Kontos, Anmelden die `integrationId` des Servers; die Ordnerangabe wird bei allen Aufrufen aus der angezeigten Ansicht mitgegeben.
- Abbrechen setzt den Versuch vor dem DELETE zurück; ein neuer OAuth-/Befehl-/External-Versuch bricht den alten ab; Statusfehler außer 404 werden bis zum Ablauf wiederholt; eine erfolgreiche leere Liste und Fehler-/Ablaufzustände beenden den Versuch. Befehle und Trennen werden vor der Ausführung bestätigt; `open()` öffnet nur `http(s)`-Adressen (`file://` getestet).
- Formularpflichtige Dienste werden mit Hinweis abgelehnt (bewusst offen).
- W269–W271 sind umgesetzt und getestet: `learnServers()` lädt bei Hinzufügen und Entfernen neu, `knownServers` ist je Ordner getrennt, `isRefused()` behandelt eine leere bekannte Liste bei fehlender Antwort fail-closed, und `lookAhead()` wiederholt nach leerer Liste oder `null` einmal nach 1,5 s. Ein endloses Neuladen ist im Code nicht nachvollziehbar.

Keine Dateien geändert.

**Merge-Freigabe für `32eb1f1`: Ja, unter Beachtung von W272, W273 und H185/H186 als Folgepunkten.**

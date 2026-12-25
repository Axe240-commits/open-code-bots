# Review 122 – Probleme mit Integrationen in der Zentrale

**Stand:** `feat/integration-problems` · `4bb2c07` auf `4846a1a` · Arbeitsbaum sauber.
**Tests:** `npm run check` im Ordner `.worktrees/routinen` eigenständig bestanden, **1088/1088 Tests in 52 Dateien**. Host-Smoke laut Hauptagent dreimal grün.

### Merge-Blocker

Keine.

### Folgepunkte

🟠 **W274 – Ausgeschalteter MCP-Server mit Konto-Problem erscheint trotzdem**
`src/gui/integrations.ts:42–51`, `gui/init.ts:2284`

`integrationProblems()` prüft `item.accounts.some((account) => account.problem !== null)` unabhängig vom Serverstatus. Trägt ein ausgeschalteter Server eine `integrationID`, deren Verbindung in OpenCode den Status `needs_auth` hat (etwa ein vor dem Ausschalten abgelaufenes OAuth-Konto), erfüllt er den Filter trotz `status: "disabled"`. Die Karte wird dann mit `serverStatus("needs_auth")` als „Anmeldung nötig“ angezeigt, obwohl ausgeschaltete Server ausdrücklich kein Problem sind. Der neue Test deckt nur einen ausgeschalteten Server ohne Konten ab (`tests/gui-plugin.test.ts:2583`). **Fix:** Server mit `status === "disabled"` vor der Konto-Prüfung ausfiltern; Test mit ausgeschaltetem Server und Account-Problem ergänzen.

🟠 **W275 – Beim Zurückwechseln in die Zentrale bleibt sie bis zu 30 s veraltet**
`gui/init.ts:2276–2280, 466–470, 1697–1709, 3161–3164`

Beispiel: Zentrale um t=0 geöffnet, Ansicht geladen und ohne Probleme angezeigt. Um t=1 Wechsel zu Agenten. Um t=2 fällt ein Server aus; das `mcp.status.*`-Event wird verworfen, weil `reloadIntegrations()` nur bei `state.tab === "control"` oder Integrationsansicht lädt. Um t=3 Rückwechsel zur Zentrale: `renderProblems()` prüft `Date.now() - asked > INTEGRATIONS_AGE` (3 s < 40 s) und lädt nicht neu. Gezeigt wird der zwischengespeicherte Stand ohne Problem; erst der nächste `pollLoop`-Lauf (bis zu 30 s später) oder ein neues Event fragt nach. **Fix:** Beim Betreten der Zentrale (`switchTab("control")`) bzw. beim Ordnerwechsel die Integrationsliste gezielt neu laden oder den Eintrag invalidieren; Test mit Wechsel weg und zurück bei geänderter Antwort ohne Poll.

🟠 **W276 – Abfragen laufen weiter, obwohl das Panel geschlossen ist**
`gui/init.ts:467, 1697–1709, 3161–3164`

`reloadIntegrations()` prüft nur `state.view.mode` und `state.tab`, nicht ob das Panel sichtbar ist. Wird das Panel geschlossen, während die Integrationsansicht offen ist oder der Tab „Zentrale“ gewählt bleibt, läuft `pollLoop` weiter und stößt alle 30 s `loadIntegrations(baseDirectory())` an; auch die Event-Handler für `mcp.status.*`, `integration.*` und `credential.*` lösen weiter Abfragen aus. Das widerspricht „nur solange die Zentrale oder die Ansicht offen ist“ und dem Kommentar „Only while they are on screen“ (`gui/init.ts:444`), weil jede Abfrage OpenCode alle Dienste prüfen lässt. **Fix:** In `reloadIntegrations()` die Panel-Sichtbarkeit prüfen (wie `markFailuresSeen()` über `Sessions.Routed()` und `Layout.PanelState("agents", session.id) === "visible"` oder ein eigenes Sichtbarkeitsflag) und bei geschlossenem Panel nicht laden; Test, dass bei geschlossenem Panel weder Poll noch Event eine Abfrage auslösen.

**H185 – Fehlende Tests und kleine Doku-Lücke**

- `integrationProblems()` hat keinen direkten Unit-Test; insbesondere der Fall aus W274, serverseitiges Problem ohne Konto, beide Fehlerfelder gleichzeitig und gesunde Dienste sind nicht einzeln abgedeckt.
- Im Kontrollzentrum fehlen Tests für Ordnerwechsel, RPC-Fehler (`listIntegrations` wirft statt `serversError`), Verlassen des Tabs ohne weitere Abfragen und das Verhalten nach W275/W276.
- Der Host-Smoke-Schritt (`scripts/host-smoke.mjs:490–499`) prüft die Freigabe über `webfetch` aus dem Code-Modus, nicht den tatsächlichen Berechtigungsdialog eines MCP-Server-Werkzeugs (z. B. `probe_ping`); der bestehende Weg wird damit nur mittelbar belegt.
- `README.de.md:126` und `README.md:89` nennen nur nicht funktionierende Dienste und nötige Anmeldung, nicht den Fall „Prüfung nicht möglich“ (`Not all integrations could be checked …`), der in der Zentrale erscheint. PLAN und STATUS passen sonst zum Stand.

### Geprüft

- Keine Endlosschleife beim Zeichnen: `loadIntegrations()` setzt `entry.asked` und `entry.view`/`error` vor dem ersten `await`, `notify()` läuft nur bei geänderter Antwort, und der Alterscheck in `renderProblems()`/`renderIntegrations()`/`serverList()` löst danach keine erneute Abfrage aus. Fehler mit gleichem Text lösen kein weiteres Neuzeichnen aus.
- Die Abschnittsanzeige erscheint bei fehlgeschlagenen Servern, `needs_auth`, Konto-Problemen und bei `serversError`/`servicesError`/RPC-Fehler; `view.serversError` und `view.servicesError` sind saniert; ohne Problem und ohne Fehler liefert `renderProblems()` `null`. Kein Eintrag in `attention()`/Tab-Zähler, keine Benachrichtigung.
- Der Ordner stammt in beiden Ladepfaden aus `baseDirectory()`; Antworten werden je Ordner getrennt über `entry.loads` abgeglichen.
- Die Nacharbeiten zu Review 121 sind wirksam: gemeinsame Redaktion in `src/redact.ts`, angewendet auf Verbindungsfehler und Statusmeldungen (`src/gui/connect.ts:47, 91`), `timeout: 30` im GUI-Wrapper (`gui/init.ts:473`), Tests für `switchServer`, `external`, Fehlerredaktion, Befehls-Hinweis und Request-Optionen.
- Freigaben für Werkzeuge laufen unverändert über `listRequests`/`openRequests` und erscheinen unter „Braucht dich“; der Host-Smoke-Schritt bestätigt den Weg bis `replyPermission`.

Keine Dateien geändert.

**Merge-Freigabe für `4bb2c07`: Ja, unter Beachtung von W274–W276 und H185 als Folgepunkten.**

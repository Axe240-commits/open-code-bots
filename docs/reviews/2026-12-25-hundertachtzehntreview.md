# Review 118 – MCP-Server pro Agent

**Stand:** `feat/mcp-per-agent` · `23483eb` auf `ac11d85` · Arbeitsbaum sauber.
**Tests:** `npm run check` im Ordner `.worktrees/routinen` eigenständig bestanden, **1061/1061 Tests in 51 Dateien**. Host-Smoke laut Hauptagent dreimal grün.

### Merge-Blocker

🔴 **K210 – MCP-Server werden immer im Plugin-Ordner statt im Ordner des Agenten gesucht**
`src/index.ts:10873–10878, 10889–10890`, `src/integrations.ts:110–115`, `src/mcp-access.ts:50–61`

`lookUpServers()` ruft `serverNames(ctx, ctx.location.directory)` auf; das ist der Ordner des Plugins, nicht das in der Session bzw. am Agenten konfigurierte `directory`. OpenCode listet MCP-Server laut `docs/OPENCODE-API.md:73` je Ordner. Läuft ein Agent mit eigenem Arbeitsordner B, während das Plugin in A steht, enthält die Liste aus A den Server aus B nicht. Bei `preset: "autonomous"` oder `"custom"` mit `mcpServers: ["wetter"]` und einem Server `neu` nur in B liefert `isRefused("neu_ping", chosen, listedA)` wegen `named.length === 0` und `listed !== null` den Wert `false`; die Regel `serverRules()` hat `neu` ebenfalls nie in `knownServers` gesehen. Der nicht gewählte Server ist damit nutzbar. Zusätzlich kann eine erfolgreiche leere Liste beim frisch geöffneten Ordner (dokumentiert in `docs/OPENCODE-API.md:73`) denselben Effekt auslösen. **Fix:** Den Ordner der jeweiligen Session bzw. des Agenten ermitteln und an `serverNames()`/`lookUpServers()` übergeben, Ergebnisse je Ordner führen und eine leere Liste nicht als vollständige, vertrauenswürdige Serverliste behandeln; Test mit Agent in anderem Ordner und Server nur dort ergänzen.

🔴 **K211 – Fehlende oder leere Serverlisten und Namenskollisionen öffnen nicht gewählte Server**
`src/mcp-access.ts:4, 44–61`, `src/mcp-access.ts:39`, `src/mcp-access.ts:59–61`

Mehrere Pfade in derselben Entscheidung sind fail-open:

- Liefert `serverNames()` eine erfolgreiche leere Liste `[]`, ist `listed !== null`; `isRefused("neu_ping", ["wetter"], [])` findet keinen Namenstreffer und gibt `false` zurück, obwohl `neu` nicht gewählt ist. `serverNames()` (`src/integrations.ts:110–115`) wiederholt die Abfrage bei leerer Liste nicht.
- Bei Timeout oder Fehler ist `listed === null`; dann enthält `servers` nur `chosen`. Für einen ungewählten Server mit gewähltem Präfix, etwa `wetter_extra_ping` bei `chosen: ["wetter"]`, matcht `prefix("wetter") = "wetter_"`, und `named.some(server => !chosen.includes(server))` ist immer `false`. Ebenso bleiben bei `listed === null` Aktionen mit `browser_`-, `opencode_`- oder `automation_`-Präfix durch `OWN_TOOLS` ungeprüft.
- `serverRules()` fügt für Server `agent` die Regel `agent_*` als `deny` und danach `agent_sidebar_*` als `allow` ein; `mayBeServer()` schließt alle Aktionen mit `agent_sidebar_` ausdrücklich aus. Ein nicht gewählter Server namens `agent_sidebar` (oder `agent` mit einem Werkzeug `sidebar_ping`) ist dadurch trotz vollständiger Liste nutzbar; die pauschale Freigabe überstimmt das Verbot.

**Fix:** Bei unbekannter oder leerer Serverliste alle serverartigen Aktionen außer eindeutig eigenen Werkzeugen ablehnen (keine Präfix-Treffer nur aus `chosen` erraten), eigene Werkzeuge über exakte Aktionsnamen statt breiter Präfixe schützen und `agent_sidebar_*` nicht pauschal nach einem Deny erlauben. Tests für leere Liste, Timeout mit `wetter_extra_ping`, `browser_`/`opencode_`-Präfixe und Server `agent_sidebar` ergänzen.

### Folgepunkte

🟠 **W263 – `opencode_list_mcp_resources` ohne Server kann alle Server offenlegen**
`src/mcp-access.ts:53–57`

Die Ressourcenprüfung nutzt `resources.some(...)`; bei leerem `resources`-Array ist das Ergebnis `false` und die Aktion wird nicht als verweigert behandelt. Laut `docs/OPENCODE-API.md:75` listet `opencode_list_mcp_resources` ohne Server alle Server als Ressourcen. **Fix:** Für die Listen-Aktion bei leeren Ressourcen nur erlauben, wenn alle bekannten Server gewählt sind, sonst ablehnen; Test mit `resources: []` ergänzen.

🟠 **W264 – Regeln blenden unbekannte Server vor dem ersten MCP-Aufruf nicht aus**
`src/index.ts:10871, 10873–10877, 10895–10904`

`knownServers` ist beim ersten `ctx.agent.transform` leer und wird erst in `guardServers()` über `lookUpServers()` gefüllt. Für `autonomous`/`custom` mit gewähltem `mcpServers` enthält der erste Regelstand dadurch keine Deny-Regeln für die übrigen Server; der Agent sieht sie in seinem Werkzeugangebot, bis irgendwann ein MCP-Aufruf den Lookup auslöst und `ctx.agent.reload()` nachläuft. Das widerspricht der Aussage in `README.de.md:128`, dass der Agent die übrigen nicht sieht. **Fix:** Serverlisten beim Start und bei MCP-Ereignissen für die relevanten Ordner laden, bevor die Agenten transformiert werden; Test auf transformierte Regeln unmittelbar nach dem Anlegen.

🟠 **W265 – Serverliste im Agent-Editor wird bei MCP-Ereignissen nicht aktualisiert**
`gui/init.ts:1663–1673, 2457–2473`

Der Ereignis-Handler bricht ab, sobald `state.view.mode !== "integrations"` ist. Die Serverauswahl im Agent-Editor (`view.mode === "edit"`) lädt zwar beim Zeichnen nach `INTEGRATIONS_AGE`, wird aber über `mcp.status.*`, `integration.*` und `credential.*` nicht neu geladen; ein neu hinzugekommener oder seinen Status ändernder Server bleibt dort bis zum nächsten manuellen Öffnen/Refresh unsichtbar bzw. veraltet. **Fix:** Bei sichtbarer Serverliste auch im Editor für `draft.directory || baseDirectory()` neu laden; GUI-Test ergänzen.

🟠 **W266 – Unbekannter Subagent-Starter führt bei MCP-Auswahl nur zu `ask` statt `deny`**
`src/subagent-permissions.ts:195–209`

Scheitert die Starter-Ermittlung oder läuft sie in den 5-s-Timeout, setzt `restrict()` den Effekt auf `"ask"`. Ein Subagent eines Bots mit `mcpServers`-Auswahl kann dadurch für einen nicht gewählten Server eine Nachfrage erhalten, die der Nutzer bestätigen kann, obwohl die Auswahl dieses Servers ausschließt. **Fix:** Bei unbekanntem Starter für serverartige Aktionen fail-closed `deny` verwenden; Test mit nicht ermittelbarem Starter ergänzen.

🟠 **H182 – Fehlende Tests:** Es fehlen Fälle für Agent mit anderem Arbeitsordner, leere/partielle Serverliste, Timeout mit Präfixkollision, `agent_sidebar`-Namenskollision, `opencode_list_mcp_resources` mit leeren Ressourcen, Sichtbarkeit vor dem ersten MCP-Aufruf, Subagent-Timeout sowie Editor-Aktualisierung bei `mcp.status.*`. Die bestehenden Tests prüfen nur den Hauptordner, nichtleere Fehlerlisten und ausgewählte Regelpfade.

**Geprüft:** Auswahl, Speichern ohne Feld, Duplikat, Export/Import und `mcpServers: null` werden erhalten bzw. fail-closed normalisiert; die normale `isRefused`-Prüfung für bekannte Server und die Subagent-Weiterleitung über `ctx.permission.assert` funktionieren im Standardfall.

Keine Dateien geändert.

**Merge-Freigabe für `23483eb`: Nein. K210 und K211 vor dem Merge schließen.**

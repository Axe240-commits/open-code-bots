# Review 120 – Nachreview MCP-Server pro Agent

**Stand:** `feat/mcp-per-agent` · `855cef3` auf `4941e16` · Arbeitsbaum sauber.
**Tests:** `npm run check` im Ordner `.worktrees/routinen` eigenständig bestanden, **1071/1071 Tests in 51 Dateien**. Host-Smoke laut Hauptagent dreimal grün.

### Merge-Blocker

Keine.

Die Korrekturen sind nachvollziehbar:

- K210 ist über `inContext()` und `ctx.location` je Hook-Instanz korrekt abgedeckt.
- K212 verweigert ohne bekannte oder aktuelle Serverliste jetzt alle serverartigen Aktionen außer den ausdrücklich genannten eigenen Werkzeugen (`src/mcp-access.ts:54–57`).
- W267 führt `knownServers` als Map je Ordner und baut die Regeln im `transform` je offener Instanz (`src/index.ts:10871–10878, 10913–10925`).
- W268 lernt beim Speichern über `view.directory` und im `transform` jedes offenen Ordners (`src/index.ts:12133, 10913–10917`).
- W263 (`opencode_list_mcp_resources` ohne Ressourcen) und W265 (Editor-Aktualisierung) sind umgesetzt; W266 ist als bewusste `ask`-Entscheidung dokumentiert.
- Ein endloses Neuladen durch `lookAhead()` oder `transform` ist im Code nicht nachvollziehbar: `knownServers` wird vor `ctx.agent.reload()` gesetzt, leere Listen lösen keinen Reload aus, und der 1,5-s-Nachlauf wiederholt höchstens einmal.

### Folgepunkte

🟠 **W269 – Entfernen eines Servers aktualisiert die Regeln nicht**
`src/index.ts:10873–10877, 10907–10925`, `src/mcp-access.ts:38–43`

`learnServers()` schreibt zwar jede geänderte Serverliste in `knownServers`, setzt `isNew` aber nur bei neu hinzugekommenen Namen; bei einer reinen Entfernung erfolgt kein `ctx.agent.reload()`. Beispiel: Server `a` (nicht gewählt) und `a_b` (gewählt) sind bekannt; die Regel `a_*` deny steht nach `a_b_*` allow und blockiert `a_b_ping`. Wird `a` entfernt, setzt `lookUpServers()` die Map auf `["a_b"]`, die alten Agentenregeln mit `a_* deny` bleiben aber erhalten, sodass der gewählte Server `a_b` weiter abgelehnt wird. **Fix:** Bei jeder inhaltlichen Änderung der Liste neu laden, nicht nur bei neuen Namen; Test mit Entfernen eines Präfix-Servers ergänzen.

🟠 **W270 – Eine frühere leere Liste plus späterer Listenfehler lässt Präfixkollisionen zu**
`src/mcp-access.ts:54–57`, `src/index.ts:10880–10883, 10907`

Nach einer erfolgreichen leeren Liste speichert `learnServers()` `[]`; `knownServers.get(directory)` ist dann ein truthy leeres Array, nicht `null`. Bei einem späteren `listed === null` greift die K212-Sperre `!listed && !known` nicht. Der Server `wetter_extra` wird angelegt, `mcp.list()` fällt aus; für `wetter_extra_ping` bei `chosen: ["wetter"]` liefert `servers = [] + chosen` den Treffer `wetter`, sodass die Aktion erlaubt wird. **Fix:** Zwischen „nie eine Liste erhalten“ und „Liste war leer“ getrennt unterscheiden bzw. bei unbekannter aktueller Liste auch bei bekanntem leeren Stand fail-closed bleiben; Regressionstest ergänzen.

🟠 **W271 – `lookAhead()` wiederholt nicht bei Timeout oder Fehler**
`src/index.ts:10887–10891`

`lookAhead()` startet die zweite Abfrage nur, wenn die erste Abfrage erfolgreich eine leere Liste (`[]`) geliefert hat. Liefert `serverNames()` wegen Timeout oder Fehler `null`, ist `null?.length !== 0` wahr; die Funktion kehrt ohne Nachlauf zurück. Wird die Liste beim Start vorübergehend nicht beantwortet, bleiben die Regel-Hide-Einträge für diesen Ordner aus, bis ein späterer `transform`/Hook erneut lernt; die Aussage aus W264 „beim Start gelernt“ gilt dann nicht. **Fix:** Auch bei `null` einen begrenzten Nachlauf auslösen; Test mit einmaligem Listenfehler beim Start.

🟠 **H184 – Fehlende Tests:** Für W269 (Serverentfernung mit Präfixkollision), W270 (leere frühere Liste, späterer Listenfehler mit `wetter_extra_ping`) und W271 (Timeout beim `lookAhead`) fehlen Regressionstests; die neuen Tests decken nur Hinzufügen, bekannte Fallbacks und zwei Ordner mit unterschiedlichen Namen ab.

**Geprüft:** Die neuen Tests in `tests/mcp-access.test.ts:68–77, 112–139` belegen die bekannten K211-Kollisionen, die Ordnerzuordnung und das Lernen vor dem ersten Aufruf. Die K210-Begründung über `inContext()`/`ctx.location` ist im Code und im Host-Smoke-Schritt nachvollziehbar.

Keine Dateien geändert.

**Merge-Freigabe für `855cef3`: Ja, unter Beachtung von W269–W271 und H184 als Folgepunkten.**

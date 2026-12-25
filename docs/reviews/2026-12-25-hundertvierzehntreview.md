# Review 114 – Integrationen und MCP-Server

**Stand:** `feat/integrations` · `d9fd8a7` auf `b4c803a` · Arbeitsbaum sauber.
**Tests:** `npm run check` eigenständig bestanden, **1016/1016 Tests in 50 Dateien**. Host-Smoke laut Hauptagent dreimal grün.

### Merge-Blocker

🔴 **K205 – Eine hängende Host-Liste blockiert beide Listen und die Ansicht dauerhaft**
`src/integrations.ts:23–28, 44–52`

`listIntegrations()` wartet mit `Promise.allSettled` auf beide Host-Aufrufe. `Promise.allSettled` wartet auch dann auf alle Eingaben, wenn eine nie auflöst; `items()` und der zweite MCP-Aufruf haben keinen Timeout. Hängt `host.mcp.list()` oder `host.integration.list()`, wird die andere erfolgreiche Liste nie zurückgegeben, der RPC antwortet nicht und die GUI bleibt bei „Integrationen werden geladen …“ stehen. Das widerspricht „Fällt eine der beiden Listen aus, bleibt die andere sichtbar“. Der neue Test deckt nur geworfene Fehler ab (`tests/integrations.test.ts:47–53`). **Fix:** Jeden Host-Aufruf einzeln mit einer Zeitgrenze versehen und bei Überschreitung als Fehler dieser Liste behandeln, sodass die andere Liste samt `serversError`/`servicesError` geliefert wird; Regressionstest mit einer nie auflösenden Liste ergänzen.

🔴 **K206 – Ordnerwechsel bei offener Ansicht lässt alte Daten stehen und akzeptiert verspätete Antworten des alten Ordners**
`gui/init.ts:439–453, 468–470, 1680–1683, 2930–2932, 3032`

`Sessions.RoutedChanged` ruft nur `notify()` und `markFailuresSeen()` auf; ein Wechsel von `props.directory` ändert in `renderPanel()` lediglich `state.panelDirectory`. `loadIntegrations()` wird dabei weder neu gestartet noch wird `integrationLoads` erhöht. Dadurch bleibt bei einem Ordnerwechsel die bisherige `state.integrations`-Anzeige stehen, bis der 30-Sekunden-Poll sie ersetzt. War beim Wechsel bereits eine Anfrage für Ordner A unterwegs, liefert sie nach dem Wechsel weiterhin `current === integrationLoads` und schreibt die Daten von A in die Ansicht für Ordner B; auch `state.integrationsError` kann aus A stammen. **Fix:** Den Ordner beim Start der Anfrage festhalten, im Ergebnis gegen den aktuellen `baseDirectory()` prüfen, bei Ordnerwechsel die Generation erhöhen und die Ansicht zurücksetzen bzw. für den neuen Ordner laden; Test mit Wechsel von `Sessions.Routed()`/`props.directory` während laufender Anfrage.

🔴 **K207 – `withoutSecrets()` entfernt nur vollständige URLs mit `://` und lässt weitere Zugangsdaten in Fehlertexten durch**
`src/integrations.ts:20–21, 65, 69, 71, 74`

Der Regex matcht ausschließlich `schema://…` und entfernt dort Userinfo sowie `?…`/`#…`. Fehlertexte des Hosts werden aber unverändert übernommen, wenn sie kein vollständiges Schema enthalten: `Authorization: Bearer sk-…`, `user:pass@host/mcp?token=abc` oder `https://host/path)/mcp?token=abc` (das `)` beendet die Trefferklasse vor dem Query) bleiben samt Zugangsdaten in `servers[].error`, `serversError`, `servicesError` oder `problem` erhalten. Der Test prüft nur ein einzelnes URL-Beispiel mit `https://` (`tests/integrations.test.ts:15, 32, 44`). **Fix:** Eine robuste Redaktion für vollständige, protokollrelative und schemalose Adressen sowie gängige Header-/Token-Formen implementieren, alle ausgegebenen Fehlerfelder darüber führen und Tests für diese Varianten ergänzen.

### Folgepunkte

🟠 **W258 – Statusobjekte ohne Nachricht werden als Anmeldefehler gewertet**
`src/integrations.ts:31–37, 70–75`, `src/gui/integrations.ts:21–24`

`accountsOf()` setzt `problem` auf `""`, sobald `item.status` irgendein Wahrheitswert ist, auch wenn `item.status.status` z. B. `"connected"` und `status.message` leer ist. `serviceStatus()` prüft `problem !== null` und zeigt deshalb „Anmeldung nötig“, obwohl kein Problem vorliegt. Für Dienste gilt dasselbe mit `item.experimental?.status` in Zeile 71; solche Einträge bleiben zudem in `services` und werden in `available` mitgezählt. **Fix:** Nur bei tatsächlichem Fehlerstatus (z. B. `needs_auth`/`error`) oder nicht leerer Meldung ein Problem setzen, sonst `null`; Test mit `{ status: "connected" }` ohne Nachricht ergänzen.

🟠 **H178 – Fehlende Tests:** `tests/integrations.test.ts` enthält keine Fälle für hängende Host-Listen, Ordnerwechsel/verspätete Antworten, Presse-/Header-Tokens oder schemalose URLs; `tests/gui-plugin.test.ts:2388–2444` prüft keinen `RoutedChanged`-Wechsel während offener Ansicht und kein Verhalten nach dem Schließen bei laufender Anfrage. Die `available`-/`services`-Abgrenzung bei gesundem `experimental.status` ist ebenfalls nicht abgedeckt.

**Geprüft:** Die einfache Trennung der beiden Listen bei geworfenen Fehlern, der zweite MCP-Blick nach einer Sekunde, die Ordnerweitergabe im RPC und die normale Anzeige von Servern, Konten und Diensten funktionieren. `npm run check` und die neue Host-Smoke-Stufe decken die Grundpfade ab; die oben genannten Timeout-, Ordner- und Sanitizer-Fälle bleiben offen.

Keine Dateien geändert.

**Merge-Freigabe für `d9fd8a7`: Nein. K205, K206 und K207 vor dem Merge schließen.**

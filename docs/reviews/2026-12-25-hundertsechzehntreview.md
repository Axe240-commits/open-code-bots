# Review 116 – Nachreview Integrationen und MCP-Server

**Stand:** `feat/integrations` · `62e2319` auf `965f5e8` · Arbeitsbaum sauber.
**Tests:** `npm run check` im Ordner `.worktrees/routinen` eigenständig bestanden, **1035/1035 Tests in 50 Dateien**. Host-Smoke laut Hauptagent dreimal grün.

### Merge-Blocker

Keine.

Die Korrekturen sind nachvollziehbar: `inTime()` liefert bei Überschreiten der 10-Sekunden-Grenze die andere Liste samt Fehler und unterbindet die zweite MCP-Abfrage (`src/integrations.ts:35–49, 75–79`). `reloadIntegrations()` fragt nur `baseDirectory()` ab, alte Ordner bleiben für den 40-Sekunden-Cache erhalten und werden beim Zeichnen nach `INTEGRATIONS_AGE` neu geladen (`gui/init.ts:84, 439–458, 2286–2293`). Die Sanitizer-Tests decken Token-only-Userinfo, leere Benutzernamen, kurze Authorization-Werte und zitierte Werte ab; `problemOf()` behandelt nur noch `needs_auth` als Problem (`src/integrations.ts:51`).

### Folgepunkte

🟠 **W260 – Bei zwei gleichzeitig sichtbaren Integrations-Panels wird nur der zuletzt gezeichnete Ordner aktualisiert**
`gui/init.ts:457–459, 471–472, 2932–2938, 3031–3038, 1671, 1695`

`state.panelDirectory` ist global und wird bei jedem `renderPanel()` auf den Ordner des jeweils zuletzt gezeichneten Panels gesetzt. Rendern zwei Panels mit A und B gleichzeitig die Integrationsansicht, ruft `reloadIntegrations()` bei Ereignissen und im 30-s-Takt nur `baseDirectory()` des zuletzt gezeichneten Panels auf. Das andere Panel wird nicht abgefragt; hat es einen kürzlich gefragten Map-Eintrag, wird es auch bei einem erneuten Zeichnen nicht neu geladen und bleibt bis zum Ablauf von `INTEGRATIONS_AGE` bzw. einem weiteren Ereignis veraltet. **Fix:** Die aktuell sichtbaren Integrations-Ordner (pro Panel) sammeln und beim Ereignis/Poll neu laden, ohne die 40-s-Altersprüfung zu umgehen; Test mit zwei Panels A/B und einem Ereignis ergänzen.

🟠 **H180 – Fehlende Tests:** `tests/integrations.test.ts:82–100` prüft kein kurzes `Bearer`/`Basic` ohne `Authorization:`-Präfix und ohne Ziffer (z. B. `got Bearer abc`), das wegen der Heuristik in `src/integrations.ts:31` unverändert bleibt. Ein Test für den Timeout während des zweiten MCP-Blicks (`SECOND_LOOK`) und ein GUI-Test für W260 mit zwei gleichzeitig sichtbaren Panels fehlen ebenfalls.

**Geprüft:** K208 (Abfragen nur des sichtbaren Ordners, 40-s-Cache), K209 (weitere Redaktionsfälle), W259 (keine zweite Abfrage nach Timeout) und W258 (Status nur bei `needs_auth`). Die neuen Tests bestehen; die oben beschriebenen Mehrpanel- und Rest-Sanitizer-Fälle bleiben als Folgepunkte offen.

Keine Dateien geändert.

**Merge-Freigabe für `62e2319`: Ja, unter Beachtung von W260 und H180 als Folgepunkten.**

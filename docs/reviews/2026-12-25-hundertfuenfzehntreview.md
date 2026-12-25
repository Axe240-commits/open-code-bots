# Review 115 – Nachreview Integrationen und MCP-Server

**Stand:** `feat/integrations` · `965f5e8` auf `d9fd8a7` · Arbeitsbaum sauber.
**Tests:** `npm run check` eigenständig bestanden, **1016/1016 Tests in 50 Dateien**. Die angegebene Zahl 1026 weicht vom tatsächlichen Worktree-Stand ab. Host-Smoke laut Hauptagent dreimal grün.

### Merge-Blocker

🔴 **K208 – `reloadIntegrations()` fragt auch Ordner ab, die nicht mehr der Ordner des Panels sind**
`gui/init.ts:436–445, 452–455, 2282–2286, 3031–3034`

`state.integrations` bleibt beim Wechsel des Panel-Ordners als Map erhalten. Nach einem Wechsel von Ordner A nach B enthält sie Einträge für A und B; `renderIntegrations()` lädt B nur beim ersten Zeichnen. Die Ereignisse `mcp.status.*`/`integration.*`/`credential.*` (Zeilen 1671) und der 30-Sekunden-Poll (Zeile 3034) rufen `reloadIntegrations()` auf, das über **alle** Map-Schlüssel iteriert. Dadurch werden bei jedem Ereignis und Poll weiterhin `listIntegrations`-Anfragen für den alten Ordner A gestellt, obwohl das Panel in B steht; die Kosten wachsen mit jedem während der geöffneten Ansicht besuchten Ordner. Wechselt man zu A zurück, zeigt `renderIntegrations()` außerdem den alten Cache-Eintrag ohne neue Abfrage (`has(directory)` ist bereits wahr), bis ein Ereignis oder der Poll nachläuft. **Fix:** Nur `baseDirectory()` neu laden und beim Ordnerwechsel alte Einträge entfernen bzw. den Cache für den neuen Ordner invalidieren; Test mit A→B-Wechsel und anschließendem Ereignis/Poll, der prüft, dass nur B abgefragt wird.

🔴 **K209 – `withoutSecrets()` lässt weiterhin Zugangsdaten durch; Token-only-Userinfo ist eine Regression**
`src/integrations.ts:23–29, 44, 65, 92, 97`

Die neue erste Regel verlangt zwingend `user:pass@` (Zeile 25). Eine URL mit Token als Benutzername wie `https://sk-geheim@host.test/mcp` oder `https://:geheim@host.test/mcp` wird deshalb nicht mehr entfernt; der alte Regex hätte die Userinfo entfernt. Ook ein kurzer Bearer-Token unter acht Zeichen (`Authorization: Bearer abc123`) bleibt wegen `{8,}` in Zeile 28 unverändert, und bei einem Wert mit Leerzeichen in Anführungszeichen (`"password": "mein geheim"`) ersetzt Zeile 29 nur `mein`, sodass ` geheim"` stehen bleibt. Diese Texte werden über `error`, `problem`, `serversError` und `servicesError` direkt an die GUI geliefert. **Fix:** Userinfo unabhängig von einem Doppelpunkt sicher entfernen (mit URL-/Autoritätskontext, damit E-Mail-Adressen in normalen Texten nicht zerstört werden), Bearer/Basic-Werte ohne Mindestlänge redigieren und zitierte Werte vollständig bis zum schließenden Anführungszeichen ersetzen; Tests für token-only Userinfo, leeren Benutzernamen, kurze Bearer-Werte und Leerzeichen in Werten ergänzen.

### Folgepunkte

🟠 **W259 – Abgelaufene `inTime()`-Aufrufe setzen im Hintergrund fort und können eine zweite Host-Abfrage auslösen**
`src/integrations.ts:32–42, 68–73`

`inTime()` beendet nur das Warten auf die Promise; die asynchrone MCP-IIFE läuft weiter. Löst der erste `host.mcp.list()` erst nach Ablauf der 10 Sekunden mit einer leeren Liste auf, wartet die IIFE anschließend noch eine Sekunde und ruft `host.mcp.list()` ein zweites Mal auf, obwohl die Anfrage gegenüber der GUI bereits als Timeout abgeschlossen ist und die Ansicht möglicherweise geschlossen wurde. **Fix:** Eine Abbruchmarke bzw. einen `AbortSignal` durch die MCP-IIFE führen und nach dem Timeout keine zweite Abfrage mehr starten; den zweiten Aufruf nur innerhalb der verbleibenden Frist ausführen.

🟠 **H179 – Fehlende Tests:** `tests/integrations.test.ts` deckt die neuen Sanitizer-Lücken aus K209 nicht ab; `tests/gui-plugin.test.ts:2445–2461` prüft nur den Wechsel A→B, aber nicht ein anschließendes Ereignis/Poll mit altem Map-Eintrag und nicht das Zurückwechseln A→B→A. Für W259 fehlt ein Test mit einer erst nach dem Timeout auflösenden ersten MCP-Antwort, die keine zweite Abfrage auslösen darf.

**Geprüft:** Die 10-Sekunden-Grenze liefert bei hängender Liste die andere Liste samt Fehlermeldung (`tests/integrations.test.ts:72–80`), die per-Ordner-Antworten werden der richtigen Map-Entsprechung zugeordnet, und `problemOf()` zeigt nur bei `needs_auth` ein Problem. Die Basis-Sanitizer-Tests bestehen; die oben genannten Formen bleiben offen.

Keine Dateien geändert.

**Merge-Freigabe für `965f5e8`: Nein. K208 und K209 vor dem Merge schließen.**

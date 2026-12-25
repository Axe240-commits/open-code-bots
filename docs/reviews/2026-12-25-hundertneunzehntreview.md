# Review 119 – Nachreview MCP-Server pro Agent

**Stand:** `feat/mcp-per-agent` · `4941e16` auf `23483eb` · Arbeitsbaum sauber.
**Tests:** `npm run check` im Ordner `.worktrees/routinen` eigenständig bestanden, **1068/1068 Tests in 51 Dateien**. Host-Smoke laut Hauptagent dreimal grün.

### Merge-Blocker

🔴 **K212 – K211 bleibt für noch nicht gelernte Server bei fehlender Serverliste offen**
`src/index.ts:10870–10883, 10894`, `src/mcp-access.ts:54–67`

`isRefused()` fällt bei `listed === null` auf `known` zurück. Wurde ein ungewählter Server aber noch nie erfolgreich gelernt – etwa weil `ctx.mcp.list()` beim Start, beim Speichern und beim ersten Aufruf fehlschlägt oder in den 3-s-Timeout läuft – enthält `known` nur die gewählten Server. Bei `chosen: ["wetter"]`, einem nicht gewählten Server `wetter_extra` und Aktion `wetter_extra_ping` gilt dann `servers = ["wetter"]`; `named` enthält nur `wetter` und ist vollständig gewählt, daher gibt `isRefused()` `false` zurück. OpenCode akzeptiert die nicht gewählte Server-Aktion, obwohl die Liste nicht verfügbar war. Dasselbe Muster trifft `opencode_list_mcp_resources` mit leeren Ressourcen (`services`/`known` leer, `servers` nur gewählt), das laut API ohne Server alle Server nennt. **Fix:** Bei `listed === null` und einem Präfix-Treffer ohne bekannte Serverliste fail-closed entscheiden, solange die Aktion nicht eindeutig einem gewählten Server zugeordnet werden kann; für Ressourcen ohne Namen dieselbe Regel anwenden. Regressionstest mit `wetter_extra` als noch nie gelerntem Server bei fehlgeschlagener `mcp.list()`-Abfrage ergänzen.

### Folgepunkte

🟠 **W267 – Globales `knownServers` mischt Server aus verschiedenen offenen Ordnern**
`src/index.ts:10870–10877, 13273–13277`, `src/mcp-access.ts:54–67`, `src/shared-instance.ts:207–253`

Die gemeinsame Core-Instanz teilt `knownServers` zwischen allen offenen Ordnern. Lernt Ordner A einen Server `github`, erhält ein Agent in Ordner B mit gewähltem Server `github_enterprise` die Regel `github_enterprise_* allow` und danach `github_* deny`; die Aktion `github_enterprise_create` trifft beide Regeln und wird durch das Deny aus dem anderen Ordner blockiert. Bei einem MCP-Listenfehler kann ein nur aus Ordner A bekannter Name außerdem im Ordner B zu einer falschen Ablehnung eines gewählten Servers führen. **Fix:** Bekannte Server je Ordner/Session zuführen und `serverRules()` nur mit den Servern des jeweiligen Ordners bilden; Test mit zwei offenen Ordnern und unterschiedlichen, sich im Präfix überschneidenden Servern ergänzen.

🟠 **W268 – Lernen beim Speichern und beim Start nutzt nicht immer den Ordner des gespeicherten Bots**
`src/index.ts:12112–12117, 14026–14030`

`save` ruft `lookUpServers()` ohne Ordner auf; `ctx.location.directory` ist dort der Ordner der verarbeiteten RPC-Instanz, nicht `view.directory` eines Bots mit eigenem Arbeitsordner. Wird ein Bot mit `directory: "/projekt-b"` aus einem Panel in `/projekt-a` per RPC gespeichert, werden nur die Server aus A gelernt. Beim Start wird `lookUpServers()` außerdem nur einmal über die erste Core-Instanz ausgeführt, nicht für später beigetretene Standorte. Die Regel „W264 beim Start und beim Speichern gelernt“ gilt daher für abweichende Arbeitsordner und Mehrfachstandorte nur eingeschränkt. **Fix:** Den Zielordner explizit übergeben (`view.directory` bzw. alle lebenden Instanzen) und dafür Tests mit abweichendem `directory` und mehreren Standorten ergänzen.

🟠 **H183 – Fehlende Tests:** Für K212 gibt es keinen Test mit einem noch nie gelernten, ungewählten Server bei fehlgeschlagener Liste; für W267 keinen Mehrordner-Test mit Präfixüberschneidung; für W268 keinen Test, der das Gelerntwerden beim Speichern eines Bots mit abweichendem Arbeitsordner prüft. Die vorhandenen Tests decken den bekannten Server-Fallback, die Kollisionen `agent`/`agent_sidebar` und die normale Sichtbarkeit ab.

**Geprüft:** Die K210-Korrektur ist richtig: Hooks laufen gebunden über `inContext()` mit dem Ordner der jeweiligen Instanz, `ctx.location` zeigt dort auf den passenden Ordner, und der K210-Test sowie der Host-Smoke-Schritt mit Server nur im Bot-Ordner bestehen. W263 (`resources: []`), W265 (Editor-Ereignisse) und W266 (bewusste `ask`-Entscheidung bei unklarem Starter) sind entsprechend umgesetzt; die bewusste Behandlung einer erfolgreichen leeren Liste bleibt als Produktentscheidung unbeanstandet.

Keine Dateien geändert.

**Merge-Freigabe für `4941e16`: Nein. K212 vor dem Merge schließen.**

# Review 123 – Dauerbetrieb und Handy

**Stand:** `feat/goal-6` · `23e1ae9` auf `55bbbea` · Arbeitsbaum sauber.
**Tests:** `npm run check` im Ordner `.worktrees/routinen` eigenständig bestanden, **1091 Tests bestanden, 1 übersprungen** (der `systemd-analyze`-Test auf macOS; unter Linux aktiv), 53 Dateien grün. Host-Smoke laut Hauptagent dreimal grün. Das Skript wurde nicht ausgeführt.

### Merge-Blocker

Keine.

### Folgepunkte

🟠 **W277 – `$` im Node-Pfad wird in der systemd-Unit nicht escaped**
`scripts/always-on.mjs:23, 53`, `tests/always-on.test.ts:9, 35`

`word()` escaped `\`, `"` und `%`. Beim Skript-Pfad wird zusätzlich `$` zu `$$` verdoppelt, beim Node-Pfad nicht: `ExecStart=${word(node)} ${word(script).replaceAll("$", "$$$$")}`. Enthält `process.execPath` ein `$` (z. B. ein Pfad mit `$`-Verzeichnis), expandiert systemd es in `ExecStart` als Umgebungsvariable oderSpecifier und startet Node mit einem verfälschten Pfad; der Dienst schlägt bei jedem Timer-Lauf fehl. Der Test deckt `$` nur im Skript-Pfad ab, nicht im Node-Pfad. **Fix:** Für beide Befehlsargumente dieselbe `$`-Verdopplung anwenden (sauber als Funktion, z. B. `.replaceAll("$", () => "$$")`, statt der missverständlichen Ersetzungszeichenkette `"$$$$"`); Test mit `$` im Node-Pfad ergänzen.

🟠 **W278 – Hängende Aufrufe können den Dienst bis zu einer Stunde blockieren**
`scripts/always-on.mjs:69–82, 111, 114, 123`

`startAndWake()` versucht standardmäßig 60-mal mit 500 ms Pause. In `main()` hat jeder einzelne `opencode`-Aufruf zwar `timeout: 60_000`, aber es gibt keine Gesamtfrist: Bleibt `opencode api post` hängen, wartet der Lauf bis zu 60 × 60 s ≈ 1 Stunde, bevor er mit Fehler endet; solange ist der systemd-Dienst aktiv und der Timer startet nicht neu, unter launchd bleibt ebenfalls ein hängender Lauf. Zusätzlich haben die Aufrufe für `launchctl`/`systemctl` in Zeile 114 und 123 gar keinen Timeout und können `install`/`remove` unbegrenzt blockieren. Der Unit-Test injiziert `call` ohne Timeout und prüft diesen Fall nicht. **Fix:** Gesamtfrist um die Wiederholungsschleife legen bzw. einen kurzen Timeout je Statusabfrage setzen (z. B. 5–10 s, Gesamtfrist 30 s) und auch für `launchctl`/`systemctl` einen Timeout verwenden; Test mit nie antwortendem `call`.

🟠 **W279 – `remove` meldet Erfolg, auch wenn der Dienst nicht gestoppt wurde; Linux ohne `daemon-reload`**
`scripts/always-on.mjs:94–103, 113–118`

Zeile 114 verschluckt jeden Fehler von `off` mit `.catch(() => undefined)`. Schlägt beim Entfernen `launchctl bootout` oder `systemctl --user disable --now` fehl (z. B. weil der Job unter einer anderen Domain geladen ist oder der User-Bus gerade nicht erreichbar ist), werden trotzdem die Dateien gelöscht und „Removed.“ ausgegeben. Ein bereits geladener launchd-Job oder systemd-Timer bleibt dann in der Erinnerung des Dienstmanagers aktiv und kann weiter alle fünf Minuten laufen, obwohl die Dateien weg sind. Auf Linux folgt nach dem Löschen der Unit-Dateien außerdem kein `daemon-reload`, sodass systemd die alten Units bis zum nächsten Reload/Neustart weiter geladen hält. **Fix:** Beim Entfernen nur den erwarteten Fall „nicht geladen/nicht installiert“ ignorieren, echte Fehler melden und den Erfolg prüfen; nach dem Löschen der Unit-Dateien `systemctl --user daemon-reload` ausführen; Fehlerfall im Test mit gemockten Kommandos abdecken.

**H187 – Tests und Doku-Präzisierung**

- Es fehlen Tests für `$` im Node-Pfad sowie für `"`/`\` in Pfaden und `&`/`<`/`>` in `Environment`-Werten (W277), für die Gesamtfrist bei hängenden Aufrufen (W278), für den `remove`-Fehlerfall und wiederholtes Installieren ohne doppelte Dienste (W279). Der `systemd-analyze`-Test prüft nur Syntax, nicht die tatsächlich ausgeführten Argumente und Umgebung, und wird auf macOS übersprungen.
- `PLAN.md:354` hakt **Headless-/Server-Betrieb** bereits ab, obwohl der systemd-Lauf laut README/STATUS noch nicht getestet ist. Entweder den Punkt bis zu einem echten Linux-Lauf offen lassen oder ausdrücklich „macOS geprüft, Linux nur statisch“ vermerken; README/STATUS sollten dabei den CI-Check mit `systemd-analyze` nennen, nicht nur „systemd nicht getestet“.
- Die Messung in `docs/OPENCODE-API.md:127` nennt eine praktische Einschränkung: Auf der Weboberfläche schickt die Eingabetaste nichts ab, der **Send**-Knopf schon. Die Handy-Anleitung (`README.md:128`, `README.de.md:165`) sollte den Knopf kurz nennen; außerdem ist im Tailscale-Befehl `49374` fest eingetragen, obwohl der Kommentar auf den Port aus `opencode service status` verweist.

### Geprüft

- Der Dienst bleibt nach Skriptende erhalten: macOS setzt `AbandonProcessGroup=true` (plutil-Lint grün), Linux `KillMode=process` für die Oneshot-Unit. Label `io.github.axe240-commits.open-code-bots` bzw. Unit-Namen `open-code-bots.*` sind fest; vor jedem Installieren wird der alte Job entfernt, sodass kein doppelter Dienst entsteht.
- Das Plugin wird über den RPC-Aufruf an `/api/rpc/agent-sidebar/list` geladen; die Erfolgs-/Fehlerbehandlung und der Abbruch nach 60 Versuchen sind getestet, die tatsächlichen Messwerte zu Datei-Auslösern, Zeitplänen, Limits und Web-Oberfläche decken sich mit README und `docs/OPENCODE-API.md`. Die Ausnahmen (Tailscale, echtes Handy, systemd-Lauf, Rechnerneustart) sind benannt.
- XML-Escaping für Pfade und Log-Datei ist korrekt (`&`, `<`, `>`), systemd escaped `%` und `\`/`"` korrekt; `ExecStart`-Skriptpfad, `Environment` und Unit-Namen sind syntaktisch gültig (systemd-analyze-Test unter Linux). Lediglich der `$`-Fall aus W277 fehlt.
- `install`/`remove` sind idempotent gedacht, `startAndWake` startet den Dienst auch bei erneutem Lauf; die Sicherheits- und Kopplungshinweise in der README entsprechen den gemessenen Grenzen (kein Rate-Limit bei falschen Passwörtern, langes Passwort, kein offener Internetserver).

Keine Dateien geändert.

**Merge-Freigabe für `23e1ae9`: Ja, unter Beachtung von W277–W279 und H187 als Folgepunkten.**

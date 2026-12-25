# Review 126 – Dokumentation und W283-Nachbesserung

**Stand:** `feat/phone` · `a82b3d9` auf `672b5c6` · Arbeitsbaum sauber.
**Tests:** `npm run check` im Ordner `.worktrees/routinen` eigenständig bestanden, **1110 Tests bestanden, 1 übersprungen**, 54 Dateien grün.

### Merge-Blocker

Keine.

Die W283-Korrektur ist richtig (`src/index.ts:1394–1398`): Nur wenn `readSessionInfoForOwnership()` die Session eindeutig als fehlend meldet (`exists: false`, also bestätigtes Nicht-Vorhandensein statt Host-Fehler), wird das Lead-Journal geschlossen, sofern der Team-Lead ein gültiges Mitglied ist. Host-Fehler führen weiter über `catch`/`continue` dazu, dass das Journal offenbleibt. Der Test `settles a change of the lead only when it is certain` deckt beide Fälle ab (Session weg vs. Host liefert Fehler) und prüft, dass `exportAll` nur im sicheren Fall durchläuft.

### Folgepunkte

🟠 **W284 – Sicherheitsaussagen in der Doku sind breiter als die Messung**
`docs/OPENCODE-API.md:129`, `PLAN.md:361`

Die Formulierungen gehen über das Gemessene hinaus:

- „Passwort und Kopplungscode standen in **keiner Datei des Hosts**“ – tatsächlich wurden nur die Konfigurations-, Daten-, State- und Cache-Ordner des Hosts durchsucht, nicht der gesamte Rechner (z. B. Shell-Historien, Temp-Dateien, andere Benutzerordner). Besser: „In den durchsuchten Konfigurations-, Daten-, State- und Cache-Ordnern standen weder Passwort noch Kopplungscode.“
- „alle 214 beschriebenen **Endpunkte**“ – gemessen wurden alle 214 in `/openapi.json` beschriebenen **Methoden**. Sauberer ist „alle 214 in `/openapi.json` beschriebenen Methoden“.
- „Eine fremde Website bekommt keine CORS-Freigabe“ – gemessen wurde ein `OPTIONS` von fremder Herkunft ohne `access-control-allow-origin`. Präziser: „Ein `OPTIONS` von fremder Herkunft enthielt kein `access-control-allow-origin`“ (oder zusätzlich einfache Cross-Origin-Requests prüfen).
- `PLAN.md:361` „Zugang nicht in Logs“ sollte ebenfalls auf die durchsuchten Ordner bezogen werden, solange keine separate Log-Prüfung außerhalb davon dokumentiert ist.

**H190 – README nennt das Fortsetzen der Routine nicht**
`README.md:133`, `README.de.md:170`, `docs/OPENCODE-API.md:127`, `PLAN.md:358`

Docs und PLAN nennen „Routinen pausieren und fortsetzen“, die README-Testliste nennt nur „pausing a routine“ bzw. „eine Routine pausieren“, obwohl laut Messung auch das Fortsetzen mit Serverbestätigung geprüft wurde. Kein Widerspruch, aber eine unnötige Lücke; die README-Testliste sollte „pausing and resuming a routine“ / „eine Routine pausieren und fortsetzen“ nennen.

### Geprüft

- `docs/OPENCODE-API.md:125–131`: Ablauf, Zeitangaben und die Einschränkungen (echtes Handy, Tailscale, systemd-Lauf, Rechnerneustart nicht getestet) sind konsistent; die gemessenen Punkte zu Handygröße, Pause/Fortsetzen, 214 Methoden mit 401, Passwortsuche und CORS sind bis auf die zu breiten Formulierungen aus W284 korrekt.
- `PLAN.md:350–363`: Goal-6-Stand ist widerspruchsfrei; Headless-Betrieb nennt macOS/launchd geprüft und Linux nur `systemd-analyze` in der CI, die offenen Punkte (echtes Handy, Tailscale-Fernzugriff, Sicherheitscheck über Fernzugriff) sind benannt.
- `README.md:111–133` und `README.de.md:149–170`: Always-on-Anleitung, Port-Hinweis, Send-Knopf und die Liste der ungetesteten Wege passen zu den bisherigen Messungen; nur das fehlende Fortsetzen in der Testliste (H190) und die bereits behobenen W277–W279-Punkte sind zu vermerken.

Keine Dateien geändert.

**Merge-Freigabe für `a82b3d9`: Ja, unter Beachtung von W284 und H190 als Folgepunkten.**

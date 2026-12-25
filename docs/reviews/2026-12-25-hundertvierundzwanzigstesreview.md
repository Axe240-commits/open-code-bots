# Review 124 – Gesamtsicherung

**Stand:** `feat/full-backup` · `2fdc64e` auf `9cdf2d3` · Arbeitsbaum sauber.
**Tests:** `npm run check` im Ordner `.worktrees/routinen` eigenständig bestanden, **1106 Tests bestanden, 1 übersprungen** (systemd-Test auf macOS), 54 Dateien grün. Host-Smoke laut Hauptagent dreimal grün.

### Merge-Blocker

🔴 **K213 – `exportAll` lässt offene Reparaturfälle still aus der Sicherung weg oder exportiert einen veralteten Stand**
`src/index.ts:13430–13447, 12053–12060, 10415–10421, 11881–11902`

`exportAll` iteriert ausschließlich `records`. Die Oberfläche (`list`) zeigt dagegen auch Einträge aus `incompleteRecords` an: `list()` nimmt `incompleteRecords.get(record.id) ?? record` und hängt zusätzlich alle nur dort vorhandenen Agenten an (`12053–12060`). `incompleteRecords` entsteht bei offenen Routine-Reparaturfällen, etwa wenn nach einem gescheiterten Chat-/Routinewechsel eine Automation nicht bestätigt entfernt werden konnte oder ein neuer Agent nicht vollständig gespeichert wurde (`10420`, `11893`, `11920`, `11960`). Dann gilt:

- Bei einem bestehenden Agenten steht in `records` noch der alte bestätigte Stand, während die Oberfläche den neuen unbestätigten Stand aus `incompleteRecords` zeigt. `exportAll` sichert still den alten Stand.
- Bei einem neuen Agenten, der nur in `incompleteRecords` steht, fehlt er in der Sicherung vollständig; `routines.error()` ist `null`, die Datei wird also ohne Fehlermeldung erzeugt.

Damit verletzt die Sicherung „alle Agenten und Teams“ und `docs/DATA-FORMAT.md:77` („Lässt sich beim Export etwas nicht lesen, entsteht keine Datei“) gerade im Reparaturfall, in dem der Nutzer eine vollständige Sicherung besonders braucht. **Fix:** `exportAll` abbrechen, solange `incompleteRecords` nicht leer ist oder offene Routine-/Deletions-Reparaturjournale bestehen (klare Meldung, dass erst nach Neustart/Klärung vollständig exportiert werden kann); Regressionstest mit `incompleteRecords`/offenem Journal erzeugen. Alternativ müssten die unbestätigten Stände konsistent und vollständig exportiert werden – der Abbruch ist der sichere Weg.

### Folgepunkte

🟠 **W280 – Fehlender Lead wird still durch ein anderes Teammitglied ersetzt**
`src/backup.ts:89–103`, `src/index.ts:13480–13481`

Scheitert der Import des Team-Leads (z. B. ungültige Skill-ID) oder fehlt er in der Sicherung, setzt `restoreBackup` `leadID: ids.get(item.leadID) ?? null`. `saveTeam` wählt bei `leadID: null` automatisch `memberIDs[0]` als neuen Lead. Die Sicherung enthält dann ein Team mit anderer Leitung; in `problems` steht nur „… members are missing“, nicht dass der Lead geändert wurde. **Fix:** Fehlt der gemappte Lead, einen eigenen Problemtext ergänzen und das Team entweder nicht anlegen oder ausdrücklich mit dem Hinweis auf die geänderte Leitung speichern; Test mit scheiterndem Lead-Agenten.

🟠 **W281 – Fehler beim Setzen der Team-Limits verhindert still Board und Routinen**
`src/backup.ts:95–103`

`setLimits` wird innerhalb des äußeren `attempt` vor Board und Routinen mit `await` ausgeführt. Wirft `setLimits` (z. B. beschädigte oder nicht beschreibbare `limits.json`), springt der Fehler in den äußeren Catch; `result.teams` ist bereits erhöht, das Team existiert, aber `setTeamBoard` und alle `saveRoutine`-Aufrufe werden nie erreicht. Der Nutzer erfährt nur vom Limits-Problem, nicht von fehlendem Board und fehlenden Routinen; ein erneuter Import würde wegen der neuen Team-ID ein weiteres Team anlegen. **Fix:** `setLimits` wie Board und Routinen in ein eigenes `attempt` legen (oder nach Board/Routinen ausführen), damit unabhängige Teile weiterlaufen; Test mit absichtlich scheiterndem `setLimits`.

🟠 **W282 – Fehlender Arbeitsordner: Agent/Team landet still im Fallback-Ordner, README verspricht eine Auswahl**
`src/backup.ts:60–66, 78–85, 94–97`, `src/index.ts:413, 13496`, `README.de.md:176`, `README.md:141`

Existiert der gespeicherte Ordner nicht, drückt `folderFor()` zwar einen Problemtext („Bitte wähle einen anderen“) und gibt `null` zurück, der Import läuft aber weiter. `normalizeInput()` setzt `directory: rawDirectory || fallbackDirectory` und nimmt damit `ctx.location.directory` des RPC-Kontexts; `saveTeam` nimmt den Ordner des Leads bzw. denselben Fallback. Der Agent/das Team wird also bereits in einem anderen Ordner angelegt, ohne dass der Nutzer ihn gewählt hat, während README „du kannst einen anderen wählen“ sagt und der Import trotzdem als „mit Problemen“ gemeldet wird. **Fix:** Entweder den Eintrag bei fehlendem Ordner überspringen und nach Ordnerauswahl erneut importieren, oder den gewählten Ersatzordner vor dem Anlegen abfragen bzw. mindestens den tatsächlich verwendeten Ordner im Problem nennen; README entsprechend korrigieren und Test mit Prüfung des resultierenden `directory`.

**H188 – Fehlende Tests und Doku-Lücken**

- `tests/backup.test.ts` deckt weder offene Reparaturfälle/`incompleteRecords` beim Export (K213) noch fehlenden Lead (W280), scheiterndes `setLimits` bei Board/Routinen (W281) oder den tatsächlichen Zielordner bei fehlendem Arbeitsordner (W282) ab. Der Fehlertest prüft nur, dass `exportAll` bei unlesbarer Memory-Datei wirft; unlesbare Team-Boards, Limits- oder Routinen-Dateien sowie mehrere Routinen je Agent sind ebenfalls nicht getestet.
- `docs/DATA-FORMAT.md:77` sollte den Reparaturfall als Grund für einen abgebrochenen Export nennen, sobald K213 behoben ist; die Aussage in `README.de.md:176`/`README.md:141` zur Ordnerauswahl muss an das tatsächliche Verhalten angepasst werden.

### Geprüft

- Der Import überschreibt nichts: bestehende Agenten/Teams mit gleicher ID werden übersprungen; neue Einträge erhalten neue IDs, Mitglieder und Lead werden über die ID-Zuordnung umgerechnet; Team-Boards, Limits und Routinen werden über die vorhandenen Handler angelegt; Routinen werden mit `enabled: false` importiert, ohne Automationen anzulegen (Test und Host-Smoke bestätigen `automations` unverändert).
- Die Datei enthält keine Chats, Session-IDs, Automations-IDs, Laufhistorie, heutige Verbräuche, Teamnachrichten oder Zugangsdaten; Memory, Skills, Boards und Limits werden exportiert, Fehler beim Lesen von Memory/Limits/Routinen/Boards verhindern die Datei (außer der Reparaturfall-Lücke K213).
- `parseBackup()` weist neuere Versionen, beschädigte Listen, fehlende Namen und doppelte IDs ab, bevor etwas importiert wird; `readImport()` prüft reguläre Dateien und die 20-MB-Grenze. Fehler einzelner Einträge werden gesammelt, die übrigen laufen weiter; die GUI zeigt vor dem Import neue, bekannte und doppelte Namen sowie den Hinweis auf ausgeschaltete Routinen und meldet Probleme sichtbar.
- Die Nacharbeiten zu Review 123 sind umgesetzt und geprüft: `argument()` escaped `$` für Node und Skript (Test mit `$` im Node-Pfad), `startAndWake()` hat eine Gesamtfrist und eigene Timeouts (60 s/10 s), `switchOff()` prüft über `isJobGone`/`isTimerGone` bis zum bestätigten Entfernen, `remove` führt auf Linux `daemon-reload` aus; die Testzeit in `tests/file-watch.test.ts` (`quiet: 500`, `patience: 10_000`, `sleep(1_200)`) hat ausreichend Puffer.

Keine Dateien geändert.

**Merge-Freigabe für `2fdc64e`: Nein. K213 vor dem Merge schließen.**

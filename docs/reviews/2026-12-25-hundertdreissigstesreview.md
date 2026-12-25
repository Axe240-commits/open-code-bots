# Review 130 – Nachprüfung zu Review 129

**Stand:** `test/backup-repairs` · `90f2b9f` auf `4ae314e` · Arbeitsbaum sauber.
**Tests:** `npm run check` im Ordner `.worktrees/routinen` eigenständig bestanden: **1124 Tests bestanden, 1 übersprungen**, 56 Dateien grün. Host-Smoke laut Hauptagent grün.

### Merge-Blocker

Keine.

W287 ist korrekt umgesetzt: `list` meldet `routines.error()` als Eintrag mit `kind: "routines"` (`src/index.ts:12066–12073`), die Listen zeigen das Banner, die Routinenansicht zeigt statt leerer Liste und Hinzufügen-Knopf das Fehlerbanner (`gui/init.ts:2858–2859`), Leertext und Veraltet-Hinweis sind ergänzt (`gui/init.ts:2895, 2925`). `PLAN.md:373` ist wie verlangt eingeschränkt.

**Der Eintrag kann bei Start oder zweitem Prozess nicht fälschlich erscheinen:** `routines.load()` läuft innerhalb von `loadState()` über `takeOverRoutines()` (`src/index.ts:10770, 7522–7527`), bevor `loadError` freigegeben wird. `list` ist über `assertLoaded()` gesperrt, solange die Daten noch laden oder ein fremder Prozess die Daten verwaltet (`src/index.ts:14092–14095`); beim Übernehmen läuft `loadState()` samt `routines.load()` erneut. Der Startwert `"The routines are not loaded yet."` erreicht `list` daher nicht. `routines.error()` stammt nur aus einem echten Lese-/Parsefehler von `routines.json`.

**Missverständnis als gewöhnlicher Reparaturfall:** Das gemeinsame Banner „Open repair cases“ / „Offene Reparaturfälle“ lädt zwar zur Verwechslung mit einem Transaktions-Reparaturfall ein, der Eintragstext sagt aber eindeutig „The routines could not be loaded … After the repair, restart OpenCode completely.“ Kein Blocker, siehe H193.

**Anleitung und Daten:** Die Warnung „Do not delete it: the plugin would lose track of the routines that OpenCode still runs.“ (`docs/TROUBLESHOOTING.md:41`, deutsch `.de.md:41`) ist inhaltlich korrekt und schützt vor dem naheliegenden Datenverlust; OpenCode-Automationen laufen sonst ungesehen weiter. Das vorherige Beenden von OpenCode und `opencode service stop` vor Kopie und Reparatur ist richtig. Keine Daten Gefährdung, nur Ergänzungswünsche unter H194.

### Folgepunkte

🟠 **W288 – Neuer-Agent-Editor bietet Routinen trotz unlesbarer `routines.json`**
`gui/init.ts:2807`, `gui/init.ts:2900–2912`, `gui/init.ts:2981`, `src/index.ts:7585–7607`

Bei `kind: "routines"` verstecken Listen und Routinenansicht den Hinzufügen-Knopf, nicht aber `newRoutineList()` im Editor für einen **neuen Agenten**. Der Nutzer kann dort eine Routine anlegen; beim Speichern wirft `saveBot()` dann vor dem Speichern des Agenten `unusable = work && routines.error()` (`src/index.ts:7606–7607`). Die ungespeicherte Routine hat außerdem keinen **Remove**-Knopf (`gui/init.ts:2981` zeigt ihn nur bei `draft.base`), sodass nur Verwerfen des gesamten Agenten-Entwurfs bleibt. Kein Datenverlust, aber Sackgasse im Fehlerzustand. **Fix:** Bei vorhandenem `routines`-Reparatureintrag auch in `newRoutineList()` das Fehlerbanner zeigen und „Add routine“ ausblenden.

**H193 – Banner-Einordnung und Sprache**
`gui/init.ts:2185–2195`, `src/index.ts:12066–12073`, `src/routines.ts:559–560`, `src/server-i18n.ts:30–33`

- Der Eintrag zu unlesbarer `routines.json` erscheint unter der Überschrift „Open repair cases“, obwohl er kein Transaktions-Reparaturfall ist und ein Neustart allein ihn nicht klärt. Sein Text ist klar genug, um kein Blocker zu sein. Eine eigene Banner-Überschrift (z. B. „Data could not be loaded“) oder ein entsprechender Hinweis im Abschnitt „A repair case is open“ würde die Einordnung verbessern.
- Der in `broken` gespeicherte Fehlertext wird beim Laden in der Start-Sprache des Betriebssystems erzeugt (`withCallLocale(undefined, loadState)`, `src/index.ts:10791`), später aber in die Sprache der Oberfläche eingebettet (`say(..., { error: unusable })`). Bei deutscher Oberfläche auf englischem System (oder umgekehrt) entsteht dadurch eine gemischte Meldung. **Fix:** Fehler als Schlüssel mit Parametern speichern oder beim Auflisten neu übersetzen und einen Test mit abweichender Start-/Oberflächensprache ergänzen.

**H194 – Doku und STATUS nachschärfen**
`docs/TROUBLESHOOTING.md:39–41`, `docs/TROUBLESHOOTING.de.md:39–41`, `STATUS.md:88`

- Die Warnung nennt nur das Löschen; ein Leeren bzw. Ersetzen durch eine gültige leere Liste führt zum selben Verlust der Zuordnung zu weiterlaufenden Automationen. „Do not delete or empty it“ wäre präziser. Außerdem fehlt ein Verweis auf das Routinen-Format in `docs/DATA-FORMAT.md#routinen-routinesjson`; bei der Meldung „written by a newer version … Please update the plugin“ sollte die Anleitung ausdrücklich das Plugin-Update statt einer Datei-Reparatur nennen.
- `STATUS.md:88` listet aus H192 die noch offenen Tests für überholte Antworten, Team-Board und mehrere Routinen; der ebenfalls in H192 genannte Test für einen bestätigten Block während laufender Hintergrundaktualisierung fehlt in der Aufzählung (entweder ergänzen oder als abgedeckt vermerken).

Keine Dateien geändert.

**Merge-Freigabe für `90f2b9f`: Ja, unter Beachtung von W288 und H193/H194 als Folgepunkten.**

# Review 125 – Nachreview Gesamtsicherung

**Stand:** `feat/full-backup` · `9c98279` auf `2fdc64e` · Arbeitsbaum sauber.
**Tests:** `npm run check` im Ordner `.worktrees/routinen` eigenständig bestanden, **1108 Tests bestanden, 1 übersprungen** (systemd-Test auf macOS), 54 Dateien grün. Host-Smoke laut Hauptagent grün.

### Merge-Blocker

Keine.

K213 ist geschlossen: `exportAll` bricht jetzt bei `incompleteRecords`, `unresolvedJournals`, offenen Routine-Journalen, Lead-Journalen und offenen Löschvorgängen mit klarer Meldung ab (`src/index.ts:13430–13437`); der Test mit offenem Routine-Journal besteht und würde ohne die Prüfung scheitern. W280 (Hinweis auf geänderte Leitung), W282 (genannter Ersatzordner) und die Doku-Anpassungen sind nachvollziehbar. W281 war wie vom Hauptagenten beschrieben ein Fehlalarm: `setLimits()` kapselt den Aufruf bereits in `attempt()` (`src/backup.ts:65–67`), und der Test „goes on after single failures“ belegt die Board- und Routinen-Anlage trotz Limits-Fehler.

### Folgepunkte

🟠 **W283 – Lead-Journal ohne Team-Chat-Session blockiert Sicherung und Änderungen dauerhaft**
`src/index.ts:1394, 13435, 5440–5443`

`reconcileTeamLeadJournals()` überspringt einen Eintrag für immer, wenn die gespeicherte Team-Chat-Session nicht mehr existiert (`if (!checked.exists) continue;` in Zeile 1394). Das kann nach einem abgebrochenen/unklar beendeten Lead-Wechsel passieren, wenn der Nutzer die Team-Chat-Session anschließend in OpenCode löscht oder sie aus anderem Grund fehlt: Das Team bleibt in `teams` mit gültigem Lead bestehen, aber `teamLeadJournals` enthält den Eintrag weiter. Jeder Neustart läuft wieder in dasselbe `continue`, `exportAll` bricht wegen `teamLeadJournals.size > 0` dauerhaft mit „Bitte starte OpenCode neu“ ab, und `saveTeam`/`removeTeam` sind über `assertNoOpenDeletionForTeam()` gesperrt – obwohl der Vorgang nicht mehr auflösbar ist. **Fix:** Wenn die Session nachweislich fehlt (`checked.exists === false`) und `team.leadID` einem der beiden Journal-Leads entspricht, das Journal schließen (Teamzustand ist dann konsistent und es gibt keinen Chat mehr umzuschalten) oder einen dokumentierten manuellen Weg anbieten; Test mit fehlender Session.

**H189 – Fehlende Tests für die Gegenrichtung und weitere Reparaturarten**

- Der neue K213-Test deckt nur ein erfundenes Routine-Journal ab. Es fehlen Tests, dass ein bereits erledigter Vorgang nicht blockiert (abgeschlossenes Routine-Journal mit `completed: true`, erfolgreich aufgelöster Lead-Wechsel, abgeschlossener Löschvorgang) sowie Fälle mit `incompleteRecords`, offenem Lead-Journal und offenem Löschjournal. Die Gegenrichtung ist im Code grundsätzlich richtig angelegt: `listRoutineJournals()` entfernt bzw. überspringt abgeschlossene Journale (`src/index.ts:5352–5355`), `clearRoutineJournal()` bereinigt `unresolvedJournals` (`5369`), `reconcileTeamLeadJournals()` räumt konsistente Journale auf (`1402–1439`), und `reconcileDeletionIntents()` entfernt abgeschlossene Intents – außer dem Sonderfall aus W283.

### Geprüft

- `src/backup.ts` vollständig: `folderFor()`/`tellFolder()` melden den tatsächlich verwendeten Ordner; die Lead-Warnung erscheint nur, wenn kein gemappter Lead existiert; `setLimits()` bleibt pro Team ein eigener `attempt`, Board und Routinen laufen danach weiter.
- Exportbedingungen und Gegenrichtung: offene Routine-/Lead-/Löschjournale und `incompleteRecords` blockieren; abgeschlossene normale Journale werden entfernt oder ignoriert; `teamLeadJournals`/Deletions werden bei aufgelöstem Zustand geleert. Der verbleibende Dauerblocker ist W283.
- Die Nacharbeiten aus Review 124 sind vollständig: Meldung für fehlende Leitung, Ersatzordner-Text, Doku in README/DATA-FORMAT/STATUS, Tests für W280/W282 und K213; `npm run check` grün.

Keine Dateien geändert.

**Merge-Freigabe für `9c98279`: Ja, unter Beachtung von W283 und H189 als Folgepunkten.**

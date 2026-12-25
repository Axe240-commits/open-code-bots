# Review 109 – Nachreview der Datei-Trigger

**Stand:** `feat/triggers` · `e31c39d` auf `36091b4` · Arbeitsbaum sauber.
**Tests:** `npm run check` eigenständig bestanden, **953/953 Tests in 48 Dateien**. Host-Smoke laut Hauptagent dreimal grün.

### Merge-Blocker

🔴 **K200 – `isBusy` prüft bei Team-Mitgliedern und Lead nur den eigenen Chat, nicht die Delegations- oder Team-Session**
`src/index.ts:7316–7324, 7236–7243, 7272–7284`, `src/run-history.ts:645–698`, `src/file-watch.ts:240–254`

Ablauf: Ein Team besitzt eine Datei-Routine; beim Start des Team-Laufs wartet `startedByRoutine()` in `run-history.ts` auf `ctx.session.context()` (Zeile 7278) und blockiert damit die Run-History-Warteschlange. Der Lead delegiert an ein Mitglied; dessen `session.execution.started` wird von `handle()` zwar sofort in `active`/`arriving` eingetragen (Zeilen 668, 680), der Lauf landet aber erst nach dem blockierten `onStarted()` in `runs`. Schreibt nun das Mitglied (oder der Lead) eine Datei im Arbeitsordner, ruft `file-watch.ts:250` `runs(id)` auf. Für die eigene Datei-Routine des Mitglieds liefert `list({ agentId })` keinen Lauf und `isActive(chat)` prüft ausschließlich den Hauptchat des Mitglieds (`chatOf(owner).sessionID`), nicht die Delegations-Session; beim Lead ebenso nicht die Team-Session. `isBusy` ist daher `false`, `known` enthält den laufenden Zeitraum nicht, die Änderung wird als extern eingereiht und kann nach dem Quiet-Fenster einen zweiten Lauf auslösen. Das ist derselbe Fehler wie K199, nur über eine andere Session des Owners.

**Fix:** Die Aktivprüfung owner-bezogen machen: alle Sessions des Owners (Hauptchat, Team-Session und `teamDelegations`-Sessions) auf `isActive` prüfen bzw. im Run-History eine `isActiveFor(owner)`-Abfrage anbieten; zusätzlich den synthetischen Startvormerk berücksichtigen. Regressionstest mit Team-Datei-Routine, hängendem `session.context()` und einem Mitglied/Lead mit eigener Datei-Routine ergänzen.

### Folgepunkte

- **H173 – Fehlender Test:** `tests/routines-server.test.ts:598–624` prüft K199 nur im Hauptchat eines Bots; der Team-Mitglieds-/Lead-Fall aus K200 und ein eigener Datei-Trigger über `createFileTriggers()` statt manuellem `startRoutine` fehlen.
- **H171/H172:** bleiben wie in `STATUS.md` dokumentiert bewusst offen (verspätet gemeldete Löschungen; verschluckter `lastStart`-Schreibfehler).

**Geprüft und nachvollziehbar:** K198 (Token-Matcher mit Varianten-/Längenbegrenzung und Validierung nach Expansion), W252 (`realpath` und `isInside`), W253 (Zählung erst nach erfolgreichem `fire`), W254 (`keep` löscht Startzeiten erst nach einer Stunde) sowie die Team-Budgettests. Die K199-Korrektur wirkt für den Hauptchat, ist für Team-Mitglieder und Lead aber noch unvollständig.

Keine Dateien geändert.

**Merge-Freigabe für `e31c39d`: Nein. K200 vor dem Merge schließen.**

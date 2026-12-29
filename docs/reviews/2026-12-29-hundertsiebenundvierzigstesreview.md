## Review 147 – `e2ec2b1` gegen `5c650db` (`fix/editor-focus-stability`)

**Blocker:** keine.

**Folgepunkte:**

- **H222 – H221 nur teilweise geschlossen: `clearMemberSession` kann das Teamverzeichnis während `removeTeam` weiterhin neu anlegen** (`src/team-chat.ts:565-571`, `src/index.ts:14201`, `src/index.ts:14267`): Der neue Check `if (!deps.getTeam(teamId)) return;` greift erst, nachdem `removeTeam` das Team aus `teams` entfernt hat – das passiert erst nach `stageDeletionPath(teamDir)` und den Session-Löschungen. Eine durch `stopTeam` ausgelöste `clearMemberSession`-Fortsetzung kann daher vor diesem Filter starten, den alten Cache-Eintrag löschen und über `save` → `deps.writeFile` (inkl. `ensureTeamDir` in `writeFileAtomic`) `teams/<id>/CHAT.json` bzw. das Verzeichnis nach dem Staging neu anlegen. Der Check verhindert nur das späte Fenster nach `teams = teams.filter(...)`. Fix: in-flight Wake-/Cancellation-Bereinigungen vor dem Staging abwarten (z. B. laufende Promise-Liste im Team-Chat führen und in `drain` einbeziehen) oder ein synchrones „deleting“-Flag setzen, bevor `stageDeletionPath` läuft; Regressionstest mit verzögertem `setMemberSession` + `stopTeam`/`removeTeam` fehlt weiterhin.
- **W304** bleibt wie in `STATUS.md` vermerkt offen: Fehler beim Entfernen der Arbeits-Sessions werden in `cleanupTeamChatSessions` weiterhin still ignoriert und nicht als Reparaturfall geführt.

**Geprüft:**
- `npm run check` im Worktree `.worktrees/routinen`: **57 Dateien, 1162 Tests bestanden, 1 übersprungen**; Lint ohne Warnungen, Typecheck grün.
- **Feld-Keys vollständig und eindeutig:** Alle 24 `ui.field`-Aufrufe in `gui/init.ts` haben stabile `key`s (`field-skill-*`, `field-limit-*`, `field-agent-*`, `field-routine-*`, `field-team-*`, `field-team-chat-panel`/`field-team-chat-window`). Innerhalb einer Ansicht keine Doppelungen gefunden; Panel- und Fenster-Editor sind getrennt benannt, Dialog- und Editorfelder überschneiden sich nicht. Der Regressionstest prüft alle Felder in Team-Editor, Team-Chat und Agent-Editor.
- **`Sessions.Changed`:** Der Redraw nur bei `state.view.mode === "list"` ist ausreichend: Status-Plaketten gibt es nur in der Liste/Zentrale; im Team-Chat und im eigenen Fenster kommen `activeMembers`/`waitingMembers` über die `team-chat`-Events (`pushChanged` → `loadTeamChat`) und den 30-s-Poll, nicht über `Sessions.Changed`. Editoren, Routinen-, Integrations- und Vorlagenansichten zeigen keinen Session-Status; `Sessions.RoutedChanged`, `server.Connected`, `permission.*`, `form.*` und `rpc.agent-sidebar.changed` zeichnen weiterhin wie zuvor neu. Kein fehlender Pflicht-Redraw gefunden; der Test bestätigt Liste (Version steigt) vs. Editoren/Team-Chat (keine Version).
- **`emptyTeamInput.name = ""`:** Nur `startNewTeam` nutzt die Funktion; `saveTeamDraft` lehnt einen leeren Namen mit „Please give the team a name.“ ab, das Feld zeigt den Platzhalter, bestehende Teams und Importe setzen weiterhin ihren Namen. Test prüft leeres Feld beim neuen Team.
- **`labeled`-Breite:** Agenten- und Teamname-Gruppen in den Zeilen mit Avatar haben wieder `w: "full"` zusätzlich zu `grow`/`minW: 0`; andere `labeled`-Aufrufe nutzen unverändert den Default `w: "full"`.
- Die Fixes aus Review 144–146 (K220–K223, W301/W302, H217–H220, W300) sind im geprüften Stand unverändert intakt; `npm run check` sauber.

**Ergebnis: Freigabe erteilt.** H222 ist ein schmales Restrennen; W304 bleibt als dokumentierter offener Folgepunkt.

## Review 145 – `a0c253a` gegen `25f11a6` (`feat/team-chat`)

**Blocker:**

- **K223 – Panel und eigenes Team-Chat-Fenster teilen weiterhin Eingabefeld und Entwurf; Text kann im falschen Team landen** (`gui/init.ts:228`, `gui/init.ts:1653-1661`, `gui/init.ts:1675-1686`, `gui/init.ts:1704-1720`, `gui/init.ts:3524-3535`)
  `teamChatEd` ist weiterhin ein einziger globaler Editor, und `activeTeamChatDraftId` merkt sich nur ein Team. Ablauf 1: Team A im eigenen Fenster öffnen; danach im Panel Team B öffnen. `switchTeamChatDraft(B)` schreibt den gemeinsamen Editor auf B um; das Fenster zeigt weiterhin Kopf und Nachrichten von Team A, sein Eingabefeld enthält aber den B-Entwurf. Ein Klick auf **Senden** im Fenster A ruft `sendTeamChat(teamA)` mit dem B-Text auf und postet ihn an Team A; weil `activeTeamChatDraftId` auf B steht, wird das Feld danach auch nicht geleert. Ablauf 2 (auch ohne Fenster): In Team A eine Nachricht senden und während der Antwort zu Team B wechseln. `switchTeamChatDraft` speichert den noch im Feld stehenden, bereits gesendeten Text als Entwurf für A; die Antwort löscht ihn nicht, weil `activeTeamChatDraftId` inzwischen B ist. Beim Zurückwechseln zu A steht die gesendete Nachricht wieder im Feld und kann doppelt abgeschickt werden. Fix: je Fenster einen eigenen Editor/Entwurf führen oder Panel und Fenster auf dasselbe Team festlegen; außerdem den Versand already beim Senden aus dem Entwurf nehmen bzw. pro Team „gesendet“ markieren statt erst nach der Antwort zu vergleichen.

**Warnungen:**

- **W304 – Fehler beim Löschen der Arbeits-Sessions werden still verschluckt** (`src/index.ts:7276-7288`, `src/index.ts:13434-13443`, `src/index.ts:14274-14275`): `cleanupTeamChatSessions` fängt alle Fehler von `interrupt` und `remove` ab und ignoriert sie; `removeTeam`/`removeAgent` melden danach Erfolg, obwohl die Arbeits-Chats noch existieren, und es gibt keinen Reparaturfall oder Wiederholungspfad wie bei den übrigen Löschbereinigungen. Zudem werden vor dem Entfernen aktiver Sessions weder `runHistory.observe` noch `limits.observe`/`gone` aufgerufen; letzter Verbrauch kann dadurch in Historie/Limits fehlen, und ein `member`-Eintrag bleibt in `limits` bestehen. Fix: Fehler sammeln und sichtbar/als Reparaturfall führen sowie die Session vor dem Entfernen wie bei der Delegationsbereinigung beobachten.

**Hinweise:**

- **H219 – Restfenster in K221: Abbruch während `setMemberSession`** (`src/index.ts:7350-7355`, `src/index.ts:7383-7384`): `ensureTeamMemberSession` prüft `isCancelled` vor `teamChat.setMemberSession`, aber nicht mehr danach. Trifft `stopTeam` genau während dieser Datei-/Lock-Operation, ist die neue Session bereits in `CHAT.json`/`sessionIndex` gespeichert; `wakeMember` sieht `isCancelled()` und gibt `null` zurück, ohne die Session wieder zu entfernen oder den Eintrag zu löschen. Die unbenutzte Arbeits-Session bleibt in OpenCode und im Chat gespeichert. Fix: nach `setMemberSession` erneut prüfen und bei Abbruch Eintrag und Host-Session aufräumen.
- **H220 – Test-/Doku-Kleinigkeit:** `STATUS.md:117` nennt weiterhin 56 Testdateien, aktuell sind es 57. Die neuen Tests decken die Panel-Entwürfe ohne eigenes Fenster ab; der Fenster-/Panel-Mischfall aus K223 fehlt.

**Geprüft:**
- `npm run check` im Worktree `.worktrees/routinen`: **57 Dateien, 1161 Tests bestanden, 1 übersprungen**; Lint ohne Warnungen, Typecheck grün.
- **K220 im Normalfall behoben:** `saveTeam`, `removeTeam` und `removeAgent` rufen `cleanupTeamChatSessions` mit Eigentümerprüfung (`isTeamChatMemberSession`) auf; `removeTeam` stoppt und `drain`t vor dem Staging, `team_chat_post` prüft Mitgliedschaft unter `withTeamResourceLocks` erneut. Keine neue Umkehrung der Lock-Reihenfolge gefunden: `withLock` → Dateilocks → `withTeamLock` bzw. Dateilocks → `withTeamLock`; `withTeamLock`-Callbacks warten nicht auf `withLock`. Restpunkte in W304.
- **K221-Kern behoben:** Generation/Mitgliedschaft wird vor/nach `create`, vor `instructions.entry.put`, vor `limits.allow` und vor `prompt` geprüft; bei Abbruch nach `create` wird die frische Session entfernt, kein Prompt abgesetzt. Das Restfenster steht in H219.
- **K222 behoben:** Team-Chat weckt nur noch mit Team-Limit (passend zu `README.de.md:204`), abgelehnte Wakes erzeugen eine sichtbare Systemnachricht, `teamSession` liefert für Team-Chat-Mitgliedssessions `null`, sodass `dayRuns` pro Lauf zählt; Test prüft `dayRuns=1` und die sichtbare Ablehnung.
- **W302 behoben:** `exportAll` übernimmt `chatMode` und `noLead`; Backup-Roundtrip-Test vorhanden.
- **H217/H218:** Fokus kehrt nach dem Senden ins Team-Chat-Feld zurück (außer Chat/andere Editoren fokussiert); beschädigtes `CHAT.json` wirft einen Fehler und bleibt unverändert; oxlint-Warnungen sind beseitigt. GUI-Fallback für das eigene Fenster bleibt intakt.

**Ergebnis: Ablehnung.** K223 kann Nachrichten an das falsche Team senden; W304 und H219 sind Folgepunkte.
